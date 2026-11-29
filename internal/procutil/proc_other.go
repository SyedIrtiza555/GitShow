//go:build !windows

package procutil

import "os/exec"

func HideConsoleWindow(_ *exec.Cmd) {}
