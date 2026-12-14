package osopen

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"gitgraph/internal/models"
	"gitgraph/internal/procutil"
)

func resolveTargetPath(repoRoot, target string) string {
	clean := strings.TrimSpace(target)
	if clean == "" {
		return strings.TrimSpace(repoRoot)
	}
	if filepath.IsAbs(clean) {
		return filepath.Clean(clean)
	}
	return filepath.Join(strings.TrimSpace(repoRoot), filepath.FromSlash(clean))
}

func OpenInExplorer(repoRoot, relOrAbsPath string) models.ActionResult {
	full := resolveTargetPath(repoRoot, relOrAbsPath)
	if full == "" {
		return models.ActionResult{Ok: false, Message: "Path cannot be empty."}
	}

	info, err := os.Stat(full)
	if err != nil {
		parent := filepath.Dir(full)
		if pInfo, pErr := os.Stat(parent); pErr == nil && pInfo.IsDir() {
			full = parent
			info = pInfo
		} else if rInfo, rErr := os.Stat(repoRoot); rErr == nil && rInfo.IsDir() {
			full = repoRoot
			info = rInfo
		} else {
			return models.ActionResult{Ok: false, Message: fmt.Sprintf("Path does not exist: %s", full)}
		}
	}

	if runtime.GOOS == "windows" {
		var cmd *exec.Cmd
		if !info.IsDir() {
			cmd = exec.Command("explorer.exe", "/select,"+full)
		} else {
			cmd = exec.Command("explorer.exe", full)
		}
		if err := cmd.Start(); err != nil {
			return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed to launch Explorer: %v", err)}
		}
		return models.ActionResult{Ok: true, Message: "Opened in File Explorer."}
	}

	cmd := exec.Command("xdg-open", full)
	if err := cmd.Start(); err != nil {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed to open path: %v", err)}
	}
	return models.ActionResult{Ok: true, Message: "Opened in file manager."}
}

func OpenInTerminal(repoRoot, relOrAbsPath string) models.ActionResult {
	full := resolveTargetPath(repoRoot, relOrAbsPath)
	if info, err := os.Stat(full); err == nil && !info.IsDir() {
		full = filepath.Dir(full)
	}
	if info, err := os.Stat(full); err != nil || !info.IsDir() {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Directory does not exist: %s", full)}
	}

	if runtime.GOOS == "windows" {
		if wtPath, err := exec.LookPath("wt.exe"); err == nil && wtPath != "" {
			cmd := exec.Command(wtPath, "-d", full)
			if err := cmd.Start(); err == nil {
				return models.ActionResult{Ok: true, Message: "Opened in Windows Terminal."}
			}
		}
		escaped := strings.ReplaceAll(full, "'", "''")
		cmd := exec.Command("cmd.exe", "/c", "start", "powershell.exe", "-NoExit", "-Command", fmt.Sprintf("Set-Location -LiteralPath '%s'", escaped))
		procutil.HideConsoleWindow(cmd)
		if err := cmd.Start(); err != nil {
			return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed to open terminal: %v", err)}
		}
		return models.ActionResult{Ok: true, Message: "Opened in PowerShell."}
	}

	return models.ActionResult{Ok: false, Message: "Terminal launch is configured for Windows."}
}

func BootstrapVSCode(repoRoot string) models.ActionResult {
	cleanRoot := strings.TrimSpace(repoRoot)
	if cleanRoot == "" {
		return models.ActionResult{Ok: false, Message: "Repository path cannot be empty."}
	}
	report, err := EnsureVSCodeWorkspace(cleanRoot)
	if err != nil {
		return models.ActionResult{
			Ok:      false,
			Message: fmt.Sprintf("Failed to write .vscode config: %v", err),
		}
	}
	if len(report.CreatedFiles) > 0 {
		return models.ActionResult{
			Ok: true,
			Message: fmt.Sprintf(
				"Generated .vscode (%s) for %s.",
				strings.Join(report.CreatedFiles, ", "),
				strings.Join(report.DetectedStacks, " + "),
			),
		}
	}
	if len(report.ExistingFiles) > 0 {
		return models.ActionResult{
			Ok:      true,
			Message: ".vscode config files are already present (nothing overwritten).",
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: "No supported dev stack manifest detected in repository.",
	}
}

func OpenInVSCode(repoRoot, relOrAbsPath string) models.ActionResult {
	full := resolveTargetPath(repoRoot, relOrAbsPath)
	if full == "" {
		return models.ActionResult{Ok: false, Message: "Path cannot be empty."}
	}

	bootstrapReport, bootstrapErr := EnsureVSCodeWorkspace(repoRoot)

	codeExe := resolveVSCodeExecutable()
	if codeExe == "" {
		if bootstrapErr == nil && len(bootstrapReport.CreatedFiles) > 0 {
			return models.ActionResult{
				Ok: false,
				Message: fmt.Sprintf(
					"Generated .vscode (%s), but VS Code ('code') was not found on PATH.",
					strings.Join(bootstrapReport.CreatedFiles, ", "),
				),
			}
		}
		return models.ActionResult{Ok: false, Message: "VS Code ('code') was not found on PATH."}
	}

	args := []string{repoRoot}
	if full != repoRoot {
		if info, err := os.Stat(full); err == nil && !info.IsDir() {
			args = []string{repoRoot, "--goto", full}
		} else {
			args = []string{full}
		}
	}

	var cmd *exec.Cmd
	if strings.HasSuffix(strings.ToLower(codeExe), ".cmd") || strings.HasSuffix(strings.ToLower(codeExe), ".bat") {
		cmdArgs := append([]string{"/c", codeExe}, args...)
		cmd = exec.Command("cmd.exe", cmdArgs...)
	} else {
		cmd = exec.Command(codeExe, args...)
	}
	procutil.HideConsoleWindow(cmd)

	if err := cmd.Start(); err != nil {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed to launch VS Code: %v", err)}
	}

	if bootstrapErr == nil && len(bootstrapReport.CreatedFiles) > 0 {
		return models.ActionResult{
			Ok: true,
			Message: fmt.Sprintf(
				"Opened in VS Code · Generated .vscode (%s) for %s.",
				strings.Join(bootstrapReport.CreatedFiles, ", "),
				strings.Join(bootstrapReport.DetectedStacks, " + "),
			),
		}
	}
	return models.ActionResult{Ok: true, Message: "Opened in VS Code."}
}

func resolveVSCodeExecutable() string {
	if p, err := exec.LookPath("code"); err == nil && p != "" {
		return p
	}
	localAppData := os.Getenv("LOCALAPPDATA")
	programFiles := os.Getenv("ProgramFiles")
	candidates := []string{
		filepath.Join(localAppData, "Programs", "Microsoft VS Code", "bin", "code.cmd"),
		filepath.Join(localAppData, "Programs", "Microsoft VS Code", "Code.exe"),
		filepath.Join(programFiles, "Microsoft VS Code", "bin", "code.cmd"),
		filepath.Join(programFiles, "Microsoft VS Code", "Code.exe"),
	}
	for _, c := range candidates {
		if c != "" {
			if _, err := os.Stat(c); err == nil {
				return c
			}
		}
	}
	return ""
}
