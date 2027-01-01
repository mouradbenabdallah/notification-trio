# Run with: TEST_LANG=fr LANG=C.UTF-8 tests/shell/run.sh tests/shell/french.sh
sleep 1
echo "     $(ev "Main.extensionManager.lookup('$UUID').stateObj._indicator.accessible_name")"
check "French description" "Main.extensionManager.lookup('$UUID').stateObj._indicator.accessible_name.includes('pas de batterie')"
