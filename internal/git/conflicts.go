package git

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"gitgraph/internal/models"
)

func (s *Service) GetConflictDetails(ctx context.Context, repoPath, filePath string) (*models.ConflictFileDetails, error) {
	clean := filepath.ToSlash(strings.TrimSpace(filePath))
	if clean == "" {
		return nil, fmt.Errorf("file path cannot be empty")
	}

	oursRes := s.git.Run(ctx, repoPath, []string{"show", ":2:" + clean}, true)
	theirsRes := s.git.Run(ctx, repoPath, []string{"show", ":3:" + clean}, true)

	full := filepath.Join(repoPath, filepath.FromSlash(clean))
	rawWorking, _ := os.ReadFile(full)
	workingStr := strings.ReplaceAll(string(rawWorking), "\r\n", "\n")

	oursLabel := "Ours (Current Branch)"
	theirsLabel := "Theirs (Incoming Change)"
	blocks := parseConflictBlocks(workingStr, &oursLabel, &theirsLabel)

	return &models.ConflictFileDetails{
		FilePath:       clean,
		OursLabel:      oursLabel,
		TheirsLabel:    theirsLabel,
		OursContent:    strings.ReplaceAll(oursRes.StdOut, "\r\n", "\n"),
		TheirsContent:  strings.ReplaceAll(theirsRes.StdOut, "\r\n", "\n"),
		WorkingContent: workingStr,
		ConflictCount:  len(blocks),
		Blocks:         blocks,
	}, nil
}

func parseConflictBlocks(working string, oursLabel, theirsLabel *string) []models.ConflictBlock {
	lines := strings.Split(working, "\n")
	var blocks []models.ConflictBlock
	idx := 0

	for i := 0; i < len(lines); i++ {
		if !strings.HasPrefix(lines[i], "<<<<<<<") {
			continue
		}
		startLine := i + 1
		if lbl := strings.TrimSpace(strings.TrimPrefix(lines[i], "<<<<<<<")); lbl != "" && *oursLabel == "Ours (Current Branch)" {
			*oursLabel = "Ours · " + lbl
		}

		i++
		var ours []string
		for i < len(lines) && !strings.HasPrefix(lines[i], "=======") && !strings.HasPrefix(lines[i], "|||||||") {
			ours = append(ours, lines[i])
			i++
		}
		if i < len(lines) && strings.HasPrefix(lines[i], "|||||||") {
			for i < len(lines) && !strings.HasPrefix(lines[i], "=======") {
				i++
			}
		}
		if i < len(lines) && strings.HasPrefix(lines[i], "=======") {
			i++
		}

		var theirs []string
		for i < len(lines) && !strings.HasPrefix(lines[i], ">>>>>>>") {
			theirs = append(theirs, lines[i])
			i++
		}
		if i < len(lines) && strings.HasPrefix(lines[i], ">>>>>>>") {
			if lbl := strings.TrimSpace(strings.TrimPrefix(lines[i], ">>>>>>>")); lbl != "" && *theirsLabel == "Theirs (Incoming Change)" {
				*theirsLabel = "Theirs · " + lbl
			}
		}

		blocks = append(blocks, models.ConflictBlock{
			Index:       idx,
			StartLine:   startLine,
			OursLines:   ours,
			TheirsLines: theirs,
		})
		idx++
	}
	return blocks
}

func (s *Service) ResolveConflictFile(ctx context.Context, repoPath, filePath, strategy string) models.ActionResult {
	clean := filepath.ToSlash(strings.TrimSpace(filePath))
	if clean == "" {
		return models.ActionResult{Ok: false, Message: "File path cannot be empty."}
	}

	switch strings.ToLower(strings.TrimSpace(strategy)) {
	case "ours":
		co := s.git.Run(ctx, repoPath, []string{"checkout", "--ours", "--", clean}, false)
		if !co.IsSuccess() {
			return models.ActionResult{Ok: false, Message: firstMessage(co.StdErr, "Failed to checkout --ours."), Command: co.FormattedCommand}
		}
		add := s.git.Run(ctx, repoPath, []string{"add", "--", clean}, false)
		if !add.IsSuccess() {
			return models.ActionResult{Ok: false, Message: firstMessage(add.StdErr, "Failed to stage resolved file."), Command: add.FormattedCommand}
		}
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("Resolved '%s' using Ours.", clean), Command: co.FormattedCommand}

	case "theirs":
		co := s.git.Run(ctx, repoPath, []string{"checkout", "--theirs", "--", clean}, false)
		if !co.IsSuccess() {
			return models.ActionResult{Ok: false, Message: firstMessage(co.StdErr, "Failed to checkout --theirs."), Command: co.FormattedCommand}
		}
		add := s.git.Run(ctx, repoPath, []string{"add", "--", clean}, false)
		if !add.IsSuccess() {
			return models.ActionResult{Ok: false, Message: firstMessage(add.StdErr, "Failed to stage resolved file."), Command: add.FormattedCommand}
		}
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("Resolved '%s' using Theirs.", clean), Command: co.FormattedCommand}

	case "both":
		full := filepath.Join(repoPath, filepath.FromSlash(clean))
		raw, err := os.ReadFile(full)
		if err != nil {
			return models.ActionResult{Ok: false, Message: fmt.Sprintf("Unable to read conflicted file: %v", err)}
		}
		merged := resolveKeepBothMarkers(strings.ReplaceAll(string(raw), "\r\n", "\n"))
		if err := os.WriteFile(full, []byte(merged), 0o644); err != nil {
			return models.ActionResult{Ok: false, Message: fmt.Sprintf("Unable to write merged file: %v", err)}
		}
		add := s.git.Run(ctx, repoPath, []string{"add", "--", clean}, false)
		if !add.IsSuccess() {
			return models.ActionResult{Ok: false, Message: firstMessage(add.StdErr, "Failed to stage resolved file."), Command: add.FormattedCommand}
		}
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("Resolved '%s' keeping Both sides.", clean), Command: add.FormattedCommand}

	default:
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Unknown conflict resolution strategy '%s'.", strategy)}
	}
}

func resolveKeepBothMarkers(content string) string {
	lines := strings.Split(content, "\n")
	out := make([]string, 0, len(lines))
	inBaseSection := false

	for _, line := range lines {
		switch {
		case strings.HasPrefix(line, "<<<<<<<"):
			inBaseSection = false
		case strings.HasPrefix(line, "|||||||"):
			inBaseSection = true
		case strings.HasPrefix(line, "======="):
			inBaseSection = false
		case strings.HasPrefix(line, ">>>>>>>"):
			inBaseSection = false
		default:
			if !inBaseSection {
				out = append(out, line)
			}
		}
	}
	return strings.Join(out, "\n")
}

func (s *Service) ContinueActiveOperation(ctx context.Context, repoPath string) models.ActionResult {
	op := s.ReadOperationState(ctx, repoPath)
	if !op.Active {
		return models.ActionResult{Ok: false, Message: "No active Git operation to continue."}
	}

	var args []string
	switch op.Kind {
	case models.OperationMerge:
		args = []string{"-c", "core.editor=true", "merge", "--continue"}
	case models.OperationRebase:
		args = []string{"-c", "core.editor=true", "rebase", "--continue"}
	case models.OperationCherryPick:
		args = []string{"-c", "core.editor=true", "cherry-pick", "--continue"}
	case models.OperationRevert:
		args = []string{"-c", "core.editor=true", "revert", "--continue"}
	default:
		return models.ActionResult{Ok: false, Message: "Unsupported active Git operation."}
	}

	res := s.git.RunWithOptions(ctx, repoPath, args, RunOptions{ExtraEnv: []string{"GIT_EDITOR=true"}})
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Completed %s cleanly.", op.Kind),
			Command: res.FormattedCommand,
		}
	}
	combined := res.StdErr
	if strings.TrimSpace(combined) == "" {
		combined = res.StdOut
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(combined, "Cannot continue — resolve remaining conflicts first."),
		Command: res.FormattedCommand,
	}
}
