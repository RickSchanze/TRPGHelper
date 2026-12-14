#!/usr/bin/env bash
set -euo pipefail

build=/var/lib/trpghelper-build
state=/var/lib/trpghelper-deploy
api=/opt/trpghelper/api
content=/opt/trpghelper/content
web=/var/www/trpghelper
app=trpghelper.service

stage() { printf '[部署] %s\n' "$*"; }

# Package hooks and repository code run as the dedicated build account.
if [[ ${1:-} == build ]]; then
    [[ $(id -un) == trpgbuild ]]
    cd "$build"
    if [[ ! -d mirror.git ]]; then git init --quiet --bare mirror.git; fi
    stage "正在从 GitHub 拉取 main，首次运行需要下载项目"
    # Keep a named ref so subsequent fetches can negotiate from the previous tip.
    ref=refs/remotes/origin/main
    # Seed upgrades from the last successful deployment if its objects are still here.
    if [[ -s $state/deployed ]] && ! git --git-dir=mirror.git show-ref --verify --quiet "$ref"; then
        previous=$(cat "$state/deployed")
        if [[ $previous =~ ^[a-f0-9]{40}$ ]] && git --git-dir=mirror.git cat-file -e "$previous^{commit}"; then
            git --git-dir=mirror.git update-ref "$ref" "$previous"
        fi
    fi
    git --git-dir=mirror.git -c http.lowSpeedLimit=1 -c http.lowSpeedTime=90 \
        fetch --progress --depth 1 https://github.com/RickSchanze/TRPGHelper.git \
        "+refs/heads/main:$ref" 2>&1 | stdbuf -oL tr '\r' '\n'
    commit=$(git --git-dir=mirror.git rev-parse "$ref")
    if [[ -f $state/deployed && $(cat "$state/deployed") == "$commit" ]]; then
        stage "已是最新版本 $commit"
        printf '%s\n' "$commit" > "$build/fetched"
        exit 0
    fi
    stage "正在解包版本 $commit"
    work=$(mktemp -d "$build/job.XXXXXXXX")
    trap 'rm -rf -- "$work"' EXIT
    git --git-dir=mirror.git archive "$commit" | tar -x -C "$work"
    cd "$work"
    for client in frontend admin keeper; do
        stage "正在安装 $client 依赖（npm ci）"
        npm --prefix "$client" ci
    done
    stage "正在运行 .NET 测试"
    /opt/dotnet/dotnet test TRPGHelper.slnx -c Publish --disable-build-servers
    stage "正在构建 API 和三个网页端（dotnet publish）"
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
    stage "正在恢复上一次部署"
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
stage "正在检查发布文件和服务状态"
for file in TRPGHelper.Api.dll wwwroot/index.html wwwroot/admin/index.html wwwroot/keeper/index.html data/规则系统.xlsx; do
    test -s "$release/$file"
done
test -d "$api/App_Data"
test -s /etc/trpghelper.env
test -d "$content"
test -d "$web"
systemctl is-active --quiet "$app"
stage "准备上线 $commit"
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
stage "正在暂停 API 并备份原版本"
systemctl stop "$app"
rsync -a --delete "$api/" "$state/previous/api/"
rsync -a --delete "$content/" "$state/previous/content/"
rsync -a --delete "$web/" "$state/previous/web/"
touch "$state/switching"

stage "正在更新 API、规则素材和网页文件"
copy_flags=(-rt --no-links --no-devices --no-specials)
rsync "${copy_flags[@]}" --perms --chmod=D755,F644 --exclude=/App_Data/ --exclude=/appsettings.Production.json "$release/" "$api/"
rsync "${copy_flags[@]}" --omit-dir-times --include='*.xlsx' --exclude='*' --delete "$release/data/" "$content/"
rsync "${copy_flags[@]}" --perms --chmod=D755,F644 "$release/wwwroot/" "$web/"
stage "正在启动 API 并检查 /health"
systemctl start "$app"
for ((attempt=0; attempt<30; attempt++)); do
    if curl -fsS --max-time 2 http://127.0.0.1:5080/health | grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'; then
        printf '%s\n' "$commit" > "$state/deployed.new"
        rm -f "$state/switching"
        mv "$state/deployed.new" "$state/deployed"
        stage "健康检查通过，已上线 $commit"
        exit 0
    fi
    sleep 2
done
echo "Health check failed" >&2
exit 1
