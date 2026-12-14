package git

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode"

	"gitgraph/internal/models"
	"gitgraph/internal/procutil"
)

type ProcessResult struct {
	ExitCode         int
	StdOut           string
	StdErr           string
	DurationMs       int64
	FormattedCommand string
}

func (r ProcessResult) IsSuccess() bool {
	return r.ExitCode == 0
}

type RunOptions struct {
	Stdin       string
	ExtraEnv    []string
	SuppressLog bool
}

type Runner struct {
	gitExecutable string
	mu            sync.RWMutex
	onExecuted    func(models.CommandLogEntry)
	onProgress    func(ProgressInfo)
}

func NewRunner() *Runner {
	return &Runner{
		gitExecutable: resolveGitExecutable(),
	}
}

func (r *Runner) SetCommandListener(fn func(models.CommandLogEntry)) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.onExecuted = fn
}

func (r *Runner) Run(ctx context.Context, workingDir string, args []string, suppressLog bool) ProcessResult {
	return r.RunWithOptions(ctx, workingDir, args, RunOptions{SuppressLog: suppressLog})
}

func (r *Runner) RunWithOptions(ctx context.Context, workingDir string, args []string, opts RunOptions) ProcessResult {
	formatted := FormatCommand(args)
	start := time.Now()

	dir := workingDir
	if info, err := os.Stat(dir); err != nil || !info.IsDir() {
		if exe, err := os.Executable(); err == nil {
			dir = filepath.Dir(exe)
		} else {
			dir, _ = os.Getwd()
		}
	}

	cmd := exec.CommandContext(ctx, r.gitExecutable, args...)
	cmd.Dir = dir
	procutil.HideConsoleWindow(cmd)

	overrides := append([]string{
		"GIT_TERMINAL_PROMPT=0",
		"LC_ALL=C.UTF-8",
	}, opts.ExtraEnv...)

	overrideKeys := make(map[string]struct{}, len(overrides))
	for _, kv := range overrides {
		if eq := strings.IndexByte(kv, '='); eq > 0 {
			overrideKeys[strings.ToUpper(kv[:eq])] = struct{}{}
		}
	}

	baseEnv := os.Environ()
	env := make([]string, 0, len(baseEnv)+len(overrides))
	for _, kv := range baseEnv {
		if eq := strings.IndexByte(kv, '='); eq > 0 {
			if _, replaced := overrideKeys[strings.ToUpper(kv[:eq])]; replaced {
				continue
			}
		}
		env = append(env, kv)
	}
	env = append(env, overrides...)
	cmd.Env = env

	if opts.Stdin != "" {
		cmd.Stdin = strings.NewReader(opts.Stdin)
	}

	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	err := cmd.Run()
	elapsed := time.Since(start).Milliseconds()

	exitCode := 0
	if err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			exitCode = exitErr.ExitCode()
		} else {
			exitCode = -1
			if stderr.Len() == 0 {
				stderr.WriteString(err.Error())
			}
		}
	}

	res := ProcessResult{
		ExitCode:         exitCode,
		StdOut:           stdout.String(),
		StdErr:           stderr.String(),
		DurationMs:       elapsed,
		FormattedCommand: formatted,
	}

	if !opts.SuppressLog {
		r.emitLog(res)
	}

	return res
}

func (r *Runner) emitLog(res ProcessResult) {
	r.mu.RLock()
	listener := r.onExecuted
	r.mu.RUnlock()
	if listener == nil {
		return
	}

	errPreview := ""
	if !res.IsSuccess() && strings.TrimSpace(res.StdErr) != "" {
		for _, line := range strings.FieldsFunc(res.StdErr, func(c rune) bool { return c == '\r' || c == '\n' }) {
			trimmed := strings.TrimSpace(line)
			if trimmed != "" {
				errPreview = trimmed
				break
			}
		}
	}

	now := time.Now()
	statusSummary := fmt.Sprintf("%d ms · exit %d", res.DurationMs, res.ExitCode)
	listener(models.CommandLogEntry{
		TimeText:      now.Format("15:04:05"),
		CommandText:   res.FormattedCommand,
		ExitCode:      res.ExitCode,
		DurationMs:    res.DurationMs,
		ErrorPreview:  errPreview,
		StatusSummary: statusSummary,
		IsError:       res.ExitCode != 0,
	})
}

func FormatCommand(args []string) string {
	var sb strings.Builder
	sb.WriteString("git")
	for _, arg := range args {
		sb.WriteByte(' ')
		clean := strings.ReplaceAll(arg, "\x1f", "%x1f")
		clean = strings.ReplaceAll(clean, "\x00", "\\0")

		needsQuotes := clean == "" || strings.ContainsRune(clean, '"')
		if !needsQuotes {
			for _, ch := range clean {
				if unicode.IsSpace(ch) {
					needsQuotes = true
					break
				}
			}
		}

		if needsQuotes {
			sb.WriteByte('"')
			sb.WriteString(strings.ReplaceAll(clean, `"`, `\"`))
			sb.WriteByte('"')
		} else {
			sb.WriteString(clean)
		}
	}
	return sb.String()
}

func resolveGitExecutable() string {
	if p, err := exec.LookPath("git"); err == nil && p != "" {
		return p
	}
	candidates := []string{
		`C:\Program Files\Git\cmd\git.exe`,
		`C:\Program Files\Git\bin\git.exe`,
		`C:\Program Files (x86)\Git\cmd\git.exe`,
	}
	for _, c := range candidates {
		if _, err := os.Stat(c); err == nil {
			return c
		}
	}
	return "git"
}
