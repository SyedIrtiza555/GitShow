package scripts

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"gitgraph/internal/models"
	"gitgraph/internal/procutil"
)

type Runner struct {
	mu       sync.Mutex
	cancel   context.CancelFunc
	active   *exec.Cmd
	onOutput func(models.ScriptOutputEvent)
	onStatus func(models.ScriptStatusEvent)
}

func NewRunner() *Runner {
	return &Runner{}
}

func (r *Runner) SetListeners(onOutput func(models.ScriptOutputEvent), onStatus func(models.ScriptStatusEvent)) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.onOutput = onOutput
	r.onStatus = onStatus
}

func (r *Runner) RunScript(workingDir string, script models.RepoScript) int {
	r.StopActive()

	ctx, cancel := context.WithCancel(context.Background())
	start := time.Now()

	cmd := exec.CommandContext(ctx, script.Executable, script.Arguments...)
	if info, err := os.Stat(workingDir); err == nil && info.IsDir() {
		cmd.Dir = workingDir
	}
	cmd.Env = buildTerminalEnv(os.Environ())
	procutil.HideConsoleWindow(cmd)

	stdoutPipe, err := cmd.StdoutPipe()
	if err != nil {
		cancel()
		r.emitStatus(false, fmt.Sprintf("Failed to open stdout: %v", err), -1, 0)
		return -1
	}
	stderrPipe, err := cmd.StderrPipe()
	if err != nil {
		cancel()
		r.emitStatus(false, fmt.Sprintf("Failed to open stderr: %v", err), -1, 0)
		return -1
	}

	r.mu.Lock()
	r.cancel = cancel
	r.active = cmd
	r.mu.Unlock()

	r.emitStatus(true, fmt.Sprintf("Running %s...", script.DisplayCommand), 0, 0)
	r.emitOutput("$ "+script.DisplayCommand, false)

	if err := cmd.Start(); err != nil {
		r.clearActive(cmd)
		cancel()
		r.emitOutput(fmt.Sprintf("[Error] %v", err), true)
		r.emitStatus(false, fmt.Sprintf("Launch error: %v", err), -1, 0)
		return -1
	}

	var wg sync.WaitGroup
	wg.Add(2)
	go func() {
		defer wg.Done()
		r.pumpLines(stdoutPipe, false)
	}()
	go func() {
		defer wg.Done()
		r.pumpLines(stderrPipe, true)
	}()

	wg.Wait()
	waitErr := cmd.Wait()
	elapsed := time.Since(start).Milliseconds()

	wasCancelled := ctx.Err() != nil
	r.clearActive(cmd)
	cancel()

	if wasCancelled {
		r.emitOutput("[Stopped by user]", true)
		r.emitStatus(false, fmt.Sprintf("Stopped (%d ms)", elapsed), -2, elapsed)
		return -2
	}

	exitCode := 0
	if waitErr != nil {
		var exitErr *exec.ExitError
		if errors.As(waitErr, &exitErr) {
			exitCode = exitErr.ExitCode()
		} else {
			exitCode = -1
		}
	}

	summary := fmt.Sprintf("Completed (%d ms · exit 0)", elapsed)
	if exitCode != 0 {
		summary = fmt.Sprintf("Failed (%d ms · exit %d)", elapsed, exitCode)
	}
	r.emitStatus(false, summary, exitCode, elapsed)
	return exitCode
}

func (r *Runner) pumpLines(reader io.Reader, isError bool) {
	scanner := bufio.NewScanner(reader)
	buf := make([]byte, 0, 64*1024)
	scanner.Buffer(buf, 1024*1024)
	for scanner.Scan() {
		line := collapseCarriageReturn(scanner.Text())
		r.emitOutput(line, isError)
	}
}

func buildTerminalEnv(base []string) []string {
	hasNoColor := false
	hasForceColor := false
	hasPyEncoding := false
	for _, kv := range base {
		upper := strings.ToUpper(kv)
		if strings.HasPrefix(upper, "NO_COLOR=") {
			hasNoColor = true
		} else if strings.HasPrefix(upper, "FORCE_COLOR=") {
			hasForceColor = true
		} else if strings.HasPrefix(upper, "PYTHONIOENCODING=") {
			hasPyEncoding = true
		}
	}
	env := make([]string, 0, len(base)+3)
	env = append(env, base...)
	if !hasNoColor && !hasForceColor {
		env = append(env, "FORCE_COLOR=1")
	}
	if !hasPyEncoding {
		env = append(env, "PYTHONIOENCODING=utf-8")
	}
	env = append(env, "NO_UPDATE_NOTIFIER=1")
	return env
}

func collapseCarriageReturn(line string) string {
	if !strings.ContainsRune(line, '\r') {
		return line
	}
	parts := strings.Split(line, "\r")
	result := ""
	for _, p := range parts {
		if p == "" {
			continue
		}
		result = p
	}
	return result
}

func (r *Runner) StopActive() {
	r.mu.Lock()
	cmd := r.active
	cancel := r.cancel
	r.mu.Unlock()

	if cancel != nil {
		cancel()
	}
	if cmd != nil && cmd.Process != nil {
		pid := cmd.Process.Pid
		if runtime.GOOS == "windows" && pid > 0 {
			killCmd := exec.Command("taskkill", "/T", "/F", "/PID", strconv.Itoa(pid))
			procutil.HideConsoleWindow(killCmd)
			_ = killCmd.Run()
		} else {
			_ = cmd.Process.Kill()
		}
	}
}

func (r *Runner) clearActive(cmd *exec.Cmd) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.active == cmd {
		r.active = nil
		r.cancel = nil
	}
}

func (r *Runner) emitOutput(line string, isError bool) {
	r.mu.Lock()
	cb := r.onOutput
	r.mu.Unlock()
	if cb != nil {
		cb(models.ScriptOutputEvent{Text: line, IsError: isError})
	}
}

func (r *Runner) emitStatus(running bool, status string, exitCode int, durationMs int64) {
	r.mu.Lock()
	cb := r.onStatus
	r.mu.Unlock()
	if cb != nil {
		cb(models.ScriptStatusEvent{
			Running:    running,
			StatusText: status,
			ExitCode:   exitCode,
			DurationMs: durationMs,
		})
	}
}
