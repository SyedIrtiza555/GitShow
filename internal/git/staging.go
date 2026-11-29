package git

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"

	"gitgraph/internal/models"
)

var hunkHeaderRe = regexp.MustCompile(`^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@`)

func (s *Service) StageFiles(ctx context.Context, repoPath string, paths []string) models.ActionResult {
	if len(paths) == 0 {
		return models.ActionResult{Ok: false, Message: "No files selected to stage."}
	}
	args := append([]string{"add", "--"}, paths...)
	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Staged %d file(s).", len(paths)),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to stage files."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) UnstageFiles(ctx context.Context, repoPath string, paths []string) models.ActionResult {
	if len(paths) == 0 {
		return models.ActionResult{Ok: false, Message: "No files selected to unstage."}
	}

	head := s.readHeadInfo(ctx, repoPath)
	var args []string
	if head.IsUnborn {
		args = append([]string{"rm", "--cached", "-r", "--"}, paths...)
	} else {
		args = append([]string{"restore", "--staged", "--"}, paths...)
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Unstaged %d file(s).", len(paths)),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to unstage files."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) StageAll(ctx context.Context, repoPath string) models.ActionResult {
	res := s.git.Run(ctx, repoPath, []string{"add", "-A"}, false)
	if res.IsSuccess() {
		return models.ActionResult{Ok: true, Message: "Staged all changes.", Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to stage all files."), Command: res.FormattedCommand}
}

func (s *Service) UnstageAll(ctx context.Context, repoPath string) models.ActionResult {
	head := s.readHeadInfo(ctx, repoPath)
	var res ProcessResult
	if head.IsUnborn {
		res = s.git.Run(ctx, repoPath, []string{"rm", "--cached", "-r", "."}, false)
	} else {
		res = s.git.Run(ctx, repoPath, []string{"reset"}, false)
	}
	if res.IsSuccess() {
		return models.ActionResult{Ok: true, Message: "Unstaged all changes.", Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to unstage all files."), Command: res.FormattedCommand}
}

func (s *Service) DiscardFiles(ctx context.Context, repoPath string, trackedPaths, untrackedPaths []string) models.ActionResult {
	if len(trackedPaths) == 0 && len(untrackedPaths) == 0 {
		return models.ActionResult{Ok: false, Message: "No files selected to discard."}
	}

	var lastCmd string
	if len(trackedPaths) > 0 {
		args := append([]string{"restore", "--"}, trackedPaths...)
		res := s.git.Run(ctx, repoPath, args, false)
		lastCmd = res.FormattedCommand
		if !res.IsSuccess() {
			return models.ActionResult{
				Ok:      false,
				Message: firstMessage(res.StdErr, "Failed to discard tracked file changes."),
				Command: res.FormattedCommand,
			}
		}
	}

	if len(untrackedPaths) > 0 {
		args := append([]string{"clean", "-f", "-d", "--"}, untrackedPaths...)
		res := s.git.Run(ctx, repoPath, args, false)
		lastCmd = res.FormattedCommand
		if !res.IsSuccess() {
			return models.ActionResult{
				Ok:      false,
				Message: firstMessage(res.StdErr, "Failed to remove untracked files."),
				Command: res.FormattedCommand,
			}
		}
	}

	total := len(trackedPaths) + len(untrackedPaths)
	return models.ActionResult{
		Ok:      true,
		Message: fmt.Sprintf("Discarded local changes in %d file(s).", total),
		Command: lastCmd,
	}
}

func (s *Service) GetWorkingFileDiff(ctx context.Context, repoPath, filePath string, staged, isUntracked bool) models.WorkingFileDiff {
	cleanPath := filepath.ToSlash(strings.TrimSpace(filePath))
	out := models.WorkingFileDiff{
		FilePath:    cleanPath,
		Staged:      staged,
		IsUntracked: isUntracked,
		Hunks:       []models.StagingHunk{},
	}

	if isUntracked && !staged {
		full := filepath.Join(repoPath, filepath.FromSlash(cleanPath))
		raw, err := os.ReadFile(full)
		if err != nil {
			return out
		}
		if bytes.IndexByte(raw, 0) >= 0 {
			out.IsBinary = true
			return out
		}
		norm := strings.ReplaceAll(string(raw), "\r\n", "\n")
		lines := strings.Split(norm, "\n")
		if len(lines) > 0 && lines[len(lines)-1] == "" {
			lines = lines[:len(lines)-1]
		}
		hunkLines := make([]models.DiffHunkLine, 0, len(lines))
		var patchSb strings.Builder
		patchSb.WriteString(fmt.Sprintf("--- /dev/null\n+++ b/%s\n@@ -0,0 +1,%d @@\n", cleanPath, len(lines)))
		for idx, l := range lines {
			hunkLines = append(hunkLines, models.DiffHunkLine{
				Index:     idx,
				Kind:      models.DiffAddition,
				Prefix:    "+",
				Content:   l,
				OldLineNo: 0,
				NewLineNo: idx + 1,
			})
			patchSb.WriteString("+" + l + "\n")
		}
		out.Hunks = []models.StagingHunk{{
			Index:    0,
			Header:   fmt.Sprintf("@@ -0,0 +1,%d @@ (New untracked file)", len(lines)),
			OldStart: 0,
			OldLines: 0,
			NewStart: 1,
			NewLines: len(lines),
			RawPatch: patchSb.String(),
			Lines:    hunkLines,
		}}
		return out
	}

	args := []string{"-c", "core.quotepath=false", "diff", "--unified=3"}
	if staged {
		args = append(args, "--cached")
	}
	args = append(args, "--", cleanPath)

	res := s.git.Run(ctx, repoPath, args, true)
	if !res.IsSuccess() || strings.TrimSpace(res.StdOut) == "" {
		return out
	}

	if strings.Contains(res.StdOut, "Binary files ") {
		out.IsBinary = true
		return out
	}

	out.Hunks = parseInteractiveHunks(res.StdOut, cleanPath)
	return out
}

func parseInteractiveHunks(rawDiff, fallbackPath string) []models.StagingHunk {
	norm := strings.ReplaceAll(rawDiff, "\r\n", "\n")
	lines := strings.Split(norm, "\n")
	if len(lines) > 0 && lines[len(lines)-1] == "" {
		lines = lines[:len(lines)-1]
	}

	var fileHeaderLines []string
	i := 0
	for i < len(lines) && !strings.HasPrefix(lines[i], "@@") {
		if strings.HasPrefix(lines[i], "diff --git") ||
			strings.HasPrefix(lines[i], "new file mode") ||
			strings.HasPrefix(lines[i], "deleted file mode") ||
			strings.HasPrefix(lines[i], "index ") ||
			strings.HasPrefix(lines[i], "--- ") ||
			strings.HasPrefix(lines[i], "+++ ") {
			fileHeaderLines = append(fileHeaderLines, lines[i])
		}
		i++
	}
	if len(fileHeaderLines) == 0 {
		fileHeaderLines = []string{
			fmt.Sprintf("--- a/%s", fallbackPath),
			fmt.Sprintf("+++ b/%s", fallbackPath),
		}
	}
	fileHeader := strings.Join(fileHeaderLines, "\n")

	var hunks []models.StagingHunk
	hunkIdx := 0

	for i < len(lines) {
		headerLine := lines[i]
		m := hunkHeaderRe.FindStringSubmatch(headerLine)
		if len(m) == 0 {
			i++
			continue
		}

		oldStart, _ := strconv.Atoi(m[1])
		oldCount := 1
		if m[2] != "" {
			oldCount, _ = strconv.Atoi(m[2])
		}
		newStart, _ := strconv.Atoi(m[3])
		newCount := 1
		if m[4] != "" {
			newCount, _ = strconv.Atoi(m[4])
		}

		i++
		var bodyRaw []string
		var hunkLines []models.DiffHunkLine
		oldNo := oldStart
		newNo := newStart
		lineIdx := 0

		for i < len(lines) && !strings.HasPrefix(lines[i], "@@") && !strings.HasPrefix(lines[i], "diff --git") {
			rawLine := lines[i]
			bodyRaw = append(bodyRaw, rawLine)
			i++

			if strings.HasPrefix(rawLine, `\ No newline at end of file`) {
				continue
			}

			prefix := " "
			content := rawLine
			if len(rawLine) > 0 {
				prefix = rawLine[:1]
				content = rawLine[1:]
			}

			switch prefix {
			case "+":
				hunkLines = append(hunkLines, models.DiffHunkLine{
					Index:     lineIdx,
					Kind:      models.DiffAddition,
					Prefix:    "+",
					Content:   content,
					OldLineNo: 0,
					NewLineNo: newNo,
				})
				newNo++
				lineIdx++
			case "-":
				hunkLines = append(hunkLines, models.DiffHunkLine{
					Index:     lineIdx,
					Kind:      models.DiffDeletion,
					Prefix:    "-",
					Content:   content,
					OldLineNo: oldNo,
					NewLineNo: 0,
				})
				oldNo++
				lineIdx++
			default:
				hunkLines = append(hunkLines, models.DiffHunkLine{
					Index:     lineIdx,
					Kind:      models.DiffContext,
					Prefix:    " ",
					Content:   content,
					OldLineNo: oldNo,
					NewLineNo: newNo,
				})
				oldNo++
				newNo++
				lineIdx++
			}
		}

		rawPatch := fileHeader + "\n" + headerLine + "\n" + strings.Join(bodyRaw, "\n") + "\n"
		hunks = append(hunks, models.StagingHunk{
			Index:    hunkIdx,
			Header:   headerLine,
			OldStart: oldStart,
			OldLines: oldCount,
			NewStart: newStart,
			NewLines: newCount,
			RawPatch: rawPatch,
			Lines:    hunkLines,
		})
		hunkIdx++
	}

	return hunks
}

func (s *Service) ApplyHunkPatch(ctx context.Context, repoPath, rawPatch string, reverse bool) models.ActionResult {
	if strings.TrimSpace(rawPatch) == "" {
		return models.ActionResult{Ok: false, Message: "Empty diff hunk patch."}
	}

	args := []string{"apply", "--cached", "--unidiff-zero"}
	if reverse {
		args = append(args, "--reverse")
	}
	args = append(args, "-")

	res := s.git.RunWithOptions(ctx, repoPath, args, RunOptions{Stdin: rawPatch})
	if res.IsSuccess() {
		msg := "Staged hunk."
		if reverse {
			msg = "Unstaged hunk."
		}
		return models.ActionResult{Ok: true, Message: msg, Command: res.FormattedCommand}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to apply hunk patch to index."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) ApplyLinePatch(
	ctx context.Context,
	repoPath, filePath string,
	hunk models.StagingHunk,
	selectedLineIndices []int,
	reverse bool,
) models.ActionResult {
	cleanPath := filepath.ToSlash(strings.TrimSpace(filePath))
	selected := make(map[int]struct{}, len(selectedLineIndices))
	for _, idx := range selectedLineIndices {
		selected[idx] = struct{}{}
	}
	if len(selected) == 0 {
		return models.ActionResult{Ok: false, Message: "Select at least one added or removed line."}
	}

	var body []string
	oldCount := 0
	newCount := 0
	changedSelected := 0

	for _, l := range hunk.Lines {
		_, isSel := selected[l.Index]
		switch l.Kind {
		case models.DiffContext:
			body = append(body, " "+l.Content)
			oldCount++
			newCount++
		case models.DiffAddition:
			if isSel {
				body = append(body, "+"+l.Content)
				newCount++
				changedSelected++
			} else if reverse {
				body = append(body, " "+l.Content)
				oldCount++
				newCount++
			}
		case models.DiffDeletion:
			if isSel {
				body = append(body, "-"+l.Content)
				oldCount++
				changedSelected++
			} else if !reverse {
				body = append(body, " "+l.Content)
				oldCount++
				newCount++
			}
		}
	}

	if changedSelected == 0 {
		return models.ActionResult{Ok: false, Message: "No added or removed lines were included in selection."}
	}

	oldHeaderStart := hunk.OldStart
	newHeaderStart := hunk.NewStart
	if newHeaderStart == 0 && newCount > 0 {
		newHeaderStart = 1
	}

	var patch strings.Builder
	if hunk.OldStart == 0 && hunk.OldLines == 0 && !reverse {
		patch.WriteString(fmt.Sprintf("--- /dev/null\n+++ b/%s\n", cleanPath))
	} else {
		patch.WriteString(fmt.Sprintf("--- a/%s\n+++ b/%s\n", cleanPath, cleanPath))
	}
	patch.WriteString(fmt.Sprintf("@@ -%d,%d +%d,%d @@\n", oldHeaderStart, oldCount, newHeaderStart, newCount))
	patch.WriteString(strings.Join(body, "\n") + "\n")

	res := s.ApplyHunkPatch(ctx, repoPath, patch.String(), reverse)
	if res.Ok {
		if reverse {
			res.Message = fmt.Sprintf("Unstaged %d selected line(s).", changedSelected)
		} else {
			res.Message = fmt.Sprintf("Staged %d selected line(s).", changedSelected)
		}
	}
	return res
}
