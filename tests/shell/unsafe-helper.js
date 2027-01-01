// Test only: lets the harness drive the shell through org.gnome.Shell.Eval.
export default class {
    enable() {
        global.context.unsafe_mode = true;
    }

    disable() {}
}
