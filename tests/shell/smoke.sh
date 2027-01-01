check "extension is active" "Main.extensionManager.lookup('$UUID').state === 1"
grep -q '\[status-trio\] enabled' "$T/shell.log" && echo "PASS enable() logged" || { echo "FAIL no enable log"; FAIL=1; }
