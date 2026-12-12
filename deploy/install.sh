#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $EUID -eq 0 ]] || { echo 'Run as root' >&2; exit 1; }
for cmd in git npm curl rsync flock runuser systemctl; do command -v "$cmd" >/dev/null; done
test -x /opt/dotnet/dotnet
test -s /etc/trpghelper.env
systemctl is-active --quiet trpghelper.service
id trpgbuild >/dev/null 2>&1 || useradd --system --user-group --home-dir /var/lib/trpghelper-build --no-create-home --shell /sbin/nologin trpgbuild
install -d -m 0750 -o trpgbuild -g trpgbuild /var/lib/trpghelper-build
install -d -m 0755 /var/lib/trpghelper-deploy /usr/local/lib/trpghelper
install -m 0755 update.sh /usr/local/lib/trpghelper/update.sh
install -m 0644 trpghelper-update.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now trpghelper-update.timer
systemctl start trpghelper-update.service
systemctl list-timers trpghelper-update.timer
