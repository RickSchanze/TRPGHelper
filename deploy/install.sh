#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
unit=trpghelper-update.service
timer=trpghelper-update.timer
state=/var/lib/trpghelper-deploy

log() { printf '[%(%H:%M:%S)T] %s\n' -1 "$*"; }
fail() { log "安装失败，$*" >&2; exit 1; }
trap 'fail "第 $LINENO 行执行失败：$BASH_COMMAND"' ERR

log "[1/4] 检查部署环境和应用状态…"
[[ $EUID -eq 0 ]] || fail "请以 root 身份执行"
for cmd in git npm curl rsync flock runuser systemctl journalctl stdbuf; do
    command -v "$cmd" >/dev/null || fail "缺少 $cmd"
done
[[ -x /opt/dotnet/dotnet ]] || fail "/opt/dotnet/dotnet 不存在或不可执行"
[[ -s /etc/trpghelper.env ]] || fail "/etc/trpghelper.env 不存在或为空"
systemctl is-active --quiet trpghelper.service || fail "trpghelper.service 未运行"

log "[2/4] 配置构建账号，安装更新脚本和 systemd 单元…"
id trpgbuild >/dev/null 2>&1 || useradd --system --user-group --home-dir /var/lib/trpghelper-build --no-create-home --shell /sbin/nologin trpgbuild
install -d -m 0750 -o trpgbuild -g trpgbuild /var/lib/trpghelper-build
install -d -m 0755 "$state" /usr/local/lib/trpghelper
install -m 0755 update.sh /usr/local/lib/trpghelper/update.sh
install -m 0644 trpghelper-update.{service,timer} /etc/systemd/system/

log "[3/4] 重新加载 systemd，启用自动更新定时器…"
systemctl daemon-reload
since=$(date +%s)
systemctl enable --now "$timer"

# Follow only this run's messages. Keep systemctl in the foreground so its
# exit code, not the journal viewer's, determines whether installation passed.
log "[4/4] 等待更新服务完成，每 10 秒报告进度。Ctrl+C 只退出等待。"
started=$SECONDS
journalctl -u "$unit" --since "@$since" -f --no-pager -o cat &
viewer=$!
heartbeat() {
    local stage
    while sleep 10; do
        stage=$(journalctl -u "$unit" --since "@$since" --grep='^\[部署\]' -n 1 -o cat --no-pager -q 2>/dev/null) || stage=''
        log "已等待 $((SECONDS - started)) 秒 · ${stage:-等待更新服务返回，另开终端可执行 systemctl status $unit --no-pager}"
    done
}
heartbeat &
reporter=$!
stop_watchers() {
    kill "$reporter" "$viewer" 2>/dev/null || true
    wait "$reporter" "$viewer" 2>/dev/null || true
}
trap stop_watchers EXIT
if ! systemctl start "$unit"; then
    log "更新失败，以下为最近 30 行日志" >&2
    journalctl -u "$unit" -n 30 --no-pager >&2
    exit 1
fi
stop_watchers
trap - EXIT
[[ -s $state/deployed ]] || fail "服务已退出，但找不到部署版本记录，请检查 journalctl -u $unit"
log "更新检查成功，已部署 $(cat "$state/deployed")，耗时 $((SECONDS - started)) 秒"
systemctl list-timers "$timer" --no-pager
