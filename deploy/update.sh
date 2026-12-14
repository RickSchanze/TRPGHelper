#!/usr/bin/env bash
set -euo pipefail

build=/var/lib/trpghelper-build
state=/var/lib/trpghelper-deploy
api=/opt/trpghelper/api
content=/opt/trpghelper/content
web=/var/www/trpghelper
app=trpghelper.service

# Package hooks and repository code run as the dedicated build account.
if [[ ${1:-} == build ]]; then
    [[ $(id -un) == trpgbuild ]]
    cd "$build"
    if [[ ! -d mirror.git ]]; then git init --bare mirror.git; fi
    git --git-dir=mirror.git fetch --depth 1 https://github.com/RickSchanze/TRPGHelper.git refs/heads/main
    commit=$(git --git-dir=mirror.git rev-parse FETCH_HEAD)
    if [[ -f $state/deployed && $(cat "$state/deployed") == "$commit" ]]; then
        printf '%s\n' "$commit" > "$build/fetched"
        exit 0
    fi
    work=$(mktemp -d "$build/job.XXXXXXXX")
    trap 'rm -rf -- "$work"' EXIT
    git --git-dir=mirror.git archive "$commit" | tar -x -C "$work"
    cd "$work"
    npm --prefix frontend ci
    npm --prefix admin ci
    npm --prefix keeper ci
    /opt/dotnet/dotnet test TRPGHelper.slnx -c Publish --disable-build-servers
    /opt/dotnet/dotnet publish src/TRPGHelper.Api -c Publish --disable-build-servers -o artifacts/server
    mkdir -p "$build/release"
    rsync -a --delete artifacts/server/ "$build/release/"
    printf '%s\n' "$commit" > "$build/fetched"
    exit 0
fi

cd /
exec 9>"$state/lock"
flock -n 9 || exit 0

restore_previous() {
    systemctl stop "$app" &&
    rsync -a --delete "$state/previous/api/" "$api/" &&
    rsync -a --delete "$state/previous/content/" "$content/" &&
    rsync -a --delete "$state/previous/web/" "$web/" &&
    systemctl start "$app" &&
    rm -f "$state/switching"
}

if [[ -f $state/switching ]]; then restore_previous; fi
runuser -u trpgbuild -- env HOME="$build" GIT_TERMINAL_PROMPT=0 /bin/bash "$0" build 9>&-
commit=$(cat "$build/fetched")
[[ $commit =~ ^[a-f0-9]{40}$ ]]
if [[ -f $state/deployed && $(cat "$state/deployed") == "$commit" ]]; then exit 0; fi

release=$build/release
for file in TRPGHelper.Api.dll wwwroot/index.html wwwroot/admin/index.html wwwroot/keeper/index.html data/规则系统.xlsx; do
    test -s "$release/$file"
done
test -d "$api/App_Data"
test -s /etc/trpghelper.env
test -d "$content"
test -d "$web"
systemctl is-active --quiet "$app"
echo "Deploying $commit"
install -d -m 700 "$state/previous"

recover() {
    result=$?
    trap - EXIT
    if (( result != 0 )); then
        if [[ -f $state/switching ]]; then
            echo "Restoring the previous deployment" >&2
            restore_previous || echo "Restore failed; see $state/previous and the service journal" >&2
        else
            systemctl start "$app"
        fi
    fi
    exit "$result"
}
trap recover EXIT
trap 'exit 1' TERM INT
systemctl stop "$app"
rsync -a --delete "$api/" "$state/previous/api/"
rsync -a --delete "$content/" "$state/previous/content/"
rsync -a --delete "$web/" "$state/previous/web/"
touch "$state/switching"

copy_flags=(-rt --no-links --no-devices --no-specials)
rsync "${copy_flags[@]}" --perms --chmod=D755,F644 --exclude=/App_Data/ --exclude=/appsettings.Production.json "$release/" "$api/"
rsync "${copy_flags[@]}" --omit-dir-times --include='*.xlsx' --exclude='*' --delete "$release/data/" "$content/"
rsync "${copy_flags[@]}" --perms --chmod=D755,F644 "$release/wwwroot/" "$web/"
systemctl start "$app"
for ((attempt=0; attempt<30; attempt++)); do
    if curl -fsS --max-time 2 http://127.0.0.1:5080/health | grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'; then
        printf '%s\n' "$commit" > "$state/deployed.new"
        rm -f "$state/switching"
        mv "$state/deployed.new" "$state/deployed"
        echo "Deployed $commit"
        exit 0
    fi
    sleep 2
done
echo "Health check failed" >&2
exit 1
