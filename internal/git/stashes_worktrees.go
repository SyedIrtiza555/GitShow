package git

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"gitgraph/internal/models"
	"gitgraph/internal/rebase"
)

func (s *Service) ReadStashes(ctx context.Context, root string) []models.StashEntry {
	res := s.git.Run(ctx, root, []string{
		"-c", "core.quotepath=false",
		"stash", "list", "-z",
		"--format=%H\x1f%h\x1f%P\x1f%gd\x1f%ar\x1f%gs",
	}, true)
	if !res.IsSuccess() || strings.TrimSpace(res.StdOut) == "" {
		return []models.StashEntry{}
	}

	records := strings.Split(res.StdOut, "\x00")
	items := make([]models.StashEntry, 0, len(records))
	for _, raw := range records {
		rec := strings.TrimLeft(raw, "\r\n")
		if rec == "" {
			continue
		}
		parts := strings.Split(rec, "\x1f")
		if len(parts) < 6 {
			continue
		}
		parents := strings.Fields(parts[2])
		baseHash := ""
		if len(parents) > 0 {
			baseHash = parents[0]
		}
		items = append(items, models.StashEntry{
			Hash:         strings.TrimSpace(parts[0]),
			ShortHash:    strings.TrimSpace(parts[1]),
			BaseHash:     baseHash,
			Selector:     strings.TrimSpace(parts[3]),
			RelativeTime: strings.TrimSpace(parts[4]),
			Summary:      strings.TrimSpace(parts[5]),
		})
	}
	return items
}

func (s *Service) StashSave(ctx context.Context, repoPath, message string, includeUntracked bool) models.ActionResult {
	args := []string{"stash", "push"}
	if includeUntracked {
		args = append(args, "-u")
	}
	if msg := strings.TrimSpace(message); msg != "" {
		args = append(args, "-m", msg)
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		out := strings.TrimSpace(res.StdOut)
		if strings.Contains(strings.ToLower(out), "no local changes") {
			return models.ActionResult{Ok: false, Message: "No local changes to stash.", Command: res.FormattedCommand}
		}
		return models.ActionResult{Ok: true, Message: firstMessage(out, "Saved working tree to stash."), Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to save stash."), Command: res.FormattedCommand}
}

func (s *Service) StashApply(ctx context.Context, repoPath, selector string, pop bool) models.ActionResult {
	sel := strings.TrimSpace(selector)
	if sel == "" {
		sel = "stash@{0}"
	}
	sub := "apply"
	if pop {
		sub = "pop"
	}
	res := s.git.Run(ctx, repoPath, []string{"stash", sub, sel}, false)
	if res.IsSuccess() {
		verb := "Applied"
		if pop {
			verb = "Popped"
		}
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("%s %s.", verb, sel), Command: res.FormattedCommand}
	}
	combined := res.StdErr
	if strings.TrimSpace(combined) == "" {
		combined = res.StdOut
	}
	return models.ActionResult{Ok: false, Message: firstMessage(combined, "Stash apply encountered conflicts or failed."), Command: res.FormattedCommand}
}

func (s *Service) StashDrop(ctx context.Context, repoPath, selector string) models.ActionResult {
	sel := strings.TrimSpace(selector)
	if sel == "" {
		return models.ActionResult{Ok: false, Message: "Stash selector cannot be empty."}
	}
	res := s.git.Run(ctx, repoPath, []string{"stash", "drop", sel}, false)
	if res.IsSuccess() {
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("Dropped %s.", sel), Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to drop stash."), Command: res.FormattedCommand}
}

func (s *Service) GetStashDiff(ctx context.Context, repoPath, selector string, maxLines int) []models.DiffLineItem {
	if maxLines <= 0 {
		maxLines = 900
	}
	sel := strings.TrimSpace(selector)
	res := s.git.Run(ctx, repoPath, []string{"-c", "core.quotepath=false", "stash", "show", "-p", "--stat", "--include-untracked", sel}, false)
	if !res.IsSuccess() {
		res = s.git.Run(ctx, repoPath, []string{"-c", "core.quotepath=false", "stash", "show", "-p", "--stat", sel}, false)
	}
	if !res.IsSuccess() {
		return []models.DiffLineItem{{Text: firstMessage(res.StdErr, "Unable to read stash diff."), Kind: models.DiffDeletion}}
	}
	return parseDiffLines(res.StdOut, maxLines)
}

func (s *Service) ReadWorktrees(ctx context.Context, root string) []models.WorktreeItem {
	res := s.git.Run(ctx, root, []string{"worktree", "list", "--porcelain"}, true)
	if !res.IsSuccess() || strings.TrimSpace(res.StdOut) == "" {
		return []models.WorktreeItem{}
	}

	normRoot := filepath.Clean(root)
	blocks := strings.Split(strings.ReplaceAll(res.StdOut, "\r\n", "\n"), "\n\n")
	items := make([]models.WorktreeItem, 0, len(blocks))

	for idx, blk := range blocks {
		lines := splitLines(blk)
		if len(lines) == 0 {
			continue
		}
		var wt models.WorktreeItem
		wt.IsMain = idx == 0

		for _, line := range lines {
			switch {
			case strings.HasPrefix(line, "worktree "):
				rawP := strings.TrimSpace(strings.TrimPrefix(line, "worktree "))
				cleanP := filepath.Clean(filepath.FromSlash(rawP))
				wt.Path = cleanP
				wt.Name = filepath.Base(cleanP)
				wt.IsCurrent = strings.EqualFold(cleanP, normRoot)
			case strings.HasPrefix(line, "HEAD "):
				sha := strings.TrimSpace(strings.TrimPrefix(line, "HEAD "))
				wt.HeadSha = sha
				if len(sha) >= 7 {
					wt.ShortSha = sha[:7]
				} else {
					wt.ShortSha = sha
				}
			case strings.HasPrefix(line, "branch "):
				ref := strings.TrimSpace(strings.TrimPrefix(line, "branch "))
				wt.Branch = strings.TrimPrefix(ref, "refs/heads/")
			case line == "detached":
				wt.IsDetached = true
				if wt.Branch == "" {
					wt.Branch = "DETACHED · " + wt.ShortSha
				}
			case strings.HasPrefix(line, "locked"):
				wt.IsLocked = true
			case strings.HasPrefix(line, "prunable"):
				wt.IsPrunable = true
			}
		}
		if wt.Path != "" {
			items = append(items, wt)
		}
	}
	return items
}

func (s *Service) AddWorktree(ctx context.Context, repoPath, folderPath, branchName string, createBranch bool) models.ActionResult {
	folder := strings.TrimSpace(folderPath)
	branch := strings.TrimSpace(branchName)
	if folder == "" || branch == "" {
		return models.ActionResult{Ok: false, Message: "Worktree folder and branch name are required."}
	}

	var args []string
	if createBranch {
		args = []string{"worktree", "add", "-b", branch, folder}
	} else {
		args = []string{"worktree", "add", folder, branch}
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("Created worktree at '%s' (%s).", folder, branch), Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to add worktree."), Command: res.FormattedCommand}
}

func (s *Service) RemoveWorktree(ctx context.Context, repoPath, folderPath string, force bool) models.ActionResult {
	folder := strings.TrimSpace(folderPath)
	if folder == "" {
		return models.ActionResult{Ok: false, Message: "Worktree path cannot be empty."}
	}
	args := []string{"worktree", "remove"}
	if force {
		args = append(args, "--force")
	}
	args = append(args, folder)

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{Ok: true, Message: fmt.Sprintf("Removed worktree '%s'.", filepath.Base(folder)), Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to remove worktree."), Command: res.FormattedCommand}
}

func (s *Service) PruneWorktrees(ctx context.Context, repoPath string) models.ActionResult {
	res := s.git.Run(ctx, repoPath, []string{"worktree", "prune"}, false)
	if res.IsSuccess() {
		return models.ActionResult{Ok: true, Message: "Pruned stale worktree metadata.", Command: res.FormattedCommand}
	}
	return models.ActionResult{Ok: false, Message: firstMessage(res.StdErr, "Failed to prune worktrees."), Command: res.FormattedCommand}
}

func (s *Service) PrepareInteractiveRebase(ctx context.Context, repoPath, baseSha string) (*models.RebasePlanInfo, error) {
	base := strings.TrimSpace(baseSha)
	if base == "" {
		return nil, fmt.Errorf("base commit SHA cannot be empty")
	}

	baseMeta := s.git.Run(ctx, repoPath, []string{"show", "--no-patch", "--format=%H\x1f%h\x1f%s", base}, true)
	if !baseMeta.IsSuccess() {
		return nil, fmt.Errorf("%s", firstMessage(baseMeta.StdErr, "Invalid base commit."))
	}
	baseParts := strings.Split(strings.TrimSpace(baseMeta.StdOut), "\x1f")
	if len(baseParts) < 3 {
		return nil, fmt.Errorf("unexpected base commit metadata")
	}

	remotes := s.readRemotesSet(ctx, repoPath)
	unpushed := s.readUnpushedCommitSet(ctx, repoPath, remotes, false)

	// Check if the range contains merge commits (standard git rebase -i skips merge commits)
	mergeCheck := s.git.Run(ctx, repoPath, []string{"rev-list", "--merges", "--count", base + "..HEAD"}, true)
	containsMerge := false
	if mergeCheck.IsSuccess() {
		if cnt, err := strconv.Atoi(strings.TrimSpace(mergeCheck.StdOut)); err == nil && cnt > 0 {
			containsMerge = true
		}
	}

	logRes := s.git.Run(ctx, repoPath, []string{
		"-c", "core.quotepath=false",
		"log", "--no-merges", "--reverse", "-z",
		"--format=%H\x1f%h\x1f%P\x1f%an\x1f%s\x1f%B",
		base + "..HEAD",
	}, true)
	if !logRes.IsSuccess() {
		return nil, fmt.Errorf("%s", firstMessage(logRes.StdErr, "Cannot compute commits between base and HEAD."))
	}

	records := strings.Split(logRes.StdOut, "\x00")
	entries := make([]models.RebaseTodoEntry, 0, len(records))
	hasPushed := false

	for _, raw := range records {
		rec := strings.TrimLeft(raw, "\r\n")
		if rec == "" {
			continue
		}
		fields := strings.Split(rec, "\x1f")
		if len(fields) < 6 {
			continue
		}
		hash := strings.TrimSpace(fields[0])
		shortH := strings.TrimSpace(fields[1])
		parents := strings.Fields(fields[2])
		if len(parents) > 1 {
			containsMerge = true
			continue
		}
		_, isUnpushed := unpushed[hash]
		isPushed := len(remotes) > 0 && !isUnpushed
		if isPushed {
			hasPushed = true
		}

		fullMsg := strings.TrimSpace(fields[5])
		entries = append(entries, models.RebaseTodoEntry{
			Hash:       hash,
			ShortHash:  shortH,
			Subject:    strings.TrimSpace(fields[4]),
			Message:    fullMsg,
			Author:     strings.TrimSpace(fields[3]),
			IsPushed:   isPushed,
			Action:     models.RebasePick,
			NewMessage: fullMsg,
		})
	}

	if len(entries) == 0 {
		if containsMerge {
			return nil, fmt.Errorf("only merge commits exist between %s and HEAD (standard interactive rebase requires at least one non-merge commit)", baseParts[1])
		}
		return nil, fmt.Errorf("no commits found between %s and HEAD", baseParts[1])
	}

	return &models.RebasePlanInfo{
		BaseSha:       baseParts[0],
		BaseShortSha:  baseParts[1],
		BaseSubject:   baseParts[2],
		ContainsMerge: containsMerge,
		HasPushed:     hasPushed,
		Entries:       entries,
	}, nil
}

func (s *Service) ExecuteInteractiveRebase(ctx context.Context, repoPath, baseSha string, entries []models.RebaseTodoEntry) models.ActionResult {
	base := strings.TrimSpace(baseSha)
	if base == "" || len(entries) == 0 {
		return models.ActionResult{Ok: false, Message: "Rebase base commit and todo entries are required."}
	}

	nonDropCount := 0
	for _, e := range entries {
		if e.Action != models.RebaseDrop {
			if nonDropCount == 0 && (e.Action == models.RebaseSquash || e.Action == models.RebaseFixup) {
				return models.ActionResult{
					Ok:      false,
					Message: fmt.Sprintf("First kept commit (%s) cannot be '%s'.", e.ShortHash, e.Action),
				}
			}
			nonDropCount++
		}
	}

	var todoLines []string
	var msgQueue []string
	for idx, e := range entries {
		// Safety guard: never pass a merge commit to `pick` in git-rebase-todo
		pRes := s.git.Run(ctx, repoPath, []string{"rev-list", "--parents", "-n", "1", e.Hash}, true)
		if pRes.IsSuccess() && len(strings.Fields(pRes.StdOut)) > 2 {
			continue
		}

		act := e.Action
		switch act {
		case models.RebasePick, models.RebaseReword, models.RebaseSquash, models.RebaseFixup, models.RebaseDrop:
		default:
			act = models.RebasePick
		}
		todoLines = append(todoLines, fmt.Sprintf("%s %s %s", act, e.Hash, e.Subject))

		if act == models.RebaseReword {
			msgQueue = append(msgQueue, strings.TrimSpace(e.NewMessage))
		} else if act == models.RebaseSquash {
			nextIsChain := idx+1 < len(entries) && (entries[idx+1].Action == models.RebaseSquash || entries[idx+1].Action == models.RebaseFixup)
			if !nextIsChain {
				msgQueue = append(msgQueue, strings.TrimSpace(e.NewMessage))
			}
		}
	}

	if len(todoLines) == 0 {
		return models.ActionResult{Ok: false, Message: "No non-merge commits to rebase."}
	}

	tmpDir, err := os.MkdirTemp("", "gitgraph-rebase-*")
	if err != nil {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed creating rebase temp dir: %v", err)}
	}
	defer os.RemoveAll(tmpDir)

	todoPath := filepath.Join(tmpDir, "git-rebase-todo")
	msgsPath := filepath.Join(tmpDir, "git-rebase-msgs.json")

	if err := os.WriteFile(todoPath, []byte(strings.Join(todoLines, "\n")+"\n"), 0o644); err != nil {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed writing rebase todo: %v", err)}
	}
	msgsRaw, _ := json.Marshal(msgQueue)
	_ = os.WriteFile(msgsPath, msgsRaw, 0o644)

	exePath, err := os.Executable()
	if err != nil {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Unable to locate executable: %v", err)}
	}
	slashExe := strings.ReplaceAll(filepath.ToSlash(exePath), "'", "'\\''")
	seqCmd := fmt.Sprintf("'%s' %s", slashExe, rebase.SeqEditorFlag)
	msgCmd := fmt.Sprintf("'%s' %s", slashExe, rebase.MsgEditorFlag)

	res := s.git.RunWithOptions(ctx, repoPath, []string{
		"-c", "sequence.editor=" + seqCmd,
		"-c", "core.editor=" + msgCmd,
		"rebase", "-i", "--autostash", base,
	}, RunOptions{
		ExtraEnv: []string{
			"GIT_SEQUENCE_EDITOR=" + seqCmd,
			"GIT_EDITOR=" + msgCmd,
			rebase.EnvTodoFile + "=" + todoPath,
			rebase.EnvMsgsFile + "=" + msgsPath,
		},
	})

	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Interactive rebase onto %s completed.", shortRef(base)),
			Command: fmt.Sprintf("git rebase -i %s", shortRef(base)),
		}
	}

	combined := strings.TrimSpace(res.StdErr + "\n" + res.StdOut)
	return models.ActionResult{
		Ok:      false,
		Message: firstErrorMessage(combined, "Interactive rebase paused on conflicts or failed."),
		Command: fmt.Sprintf("git rebase -i %s", shortRef(base)),
	}
}

func (s *Service) MoveBranch(ctx context.Context, repoPath, branchName, targetSha, resetMode string) models.ActionResult {
	name := strings.TrimSpace(branchName)
	sha := strings.TrimSpace(targetSha)
	if name == "" || sha == "" {
		return models.ActionResult{Ok: false, Message: "Branch name and target commit SHA are required."}
	}

	head := s.readHeadInfo(ctx, repoPath)
	if !head.IsDetached && head.DisplayName == name {
		return s.ResetBranch(ctx, repoPath, sha, resetMode)
	}

	res := s.git.Run(ctx, repoPath, []string{"branch", "-f", name, sha}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Moved branch '%s' to %s.", name, shortRef(sha)),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to move branch."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) GetFileHistoryHashes(ctx context.Context, repoPath, filePath string) []string {
	clean := filepath.ToSlash(strings.TrimSpace(filePath))
	if clean == "" {
		return []string{}
	}
	res := s.git.Run(ctx, repoPath, []string{"log", "--follow", "--format=%H", "--", clean}, false)
	if !res.IsSuccess() {
		return []string{}
	}
	lines := splitLines(res.StdOut)
	out := make([]string, 0, len(lines))
	for _, l := range lines {
		if h := strings.TrimSpace(l); h != "" {
			out = append(out, h)
		}
	}
	return out
}

func (s *Service) GetFileBlame(ctx context.Context, repoPath, rev, filePath string) ([]models.BlameLine, error) {
	clean := filepath.ToSlash(strings.TrimSpace(filePath))
	if clean == "" {
		return nil, fmt.Errorf("file path cannot be empty")
	}
	targetRev := strings.TrimSpace(rev)
	if targetRev == "" {
		targetRev = "HEAD"
	}

	res := s.git.Run(ctx, repoPath, []string{"-c", "core.quotepath=false", "blame", "--line-porcelain", targetRev, "--", clean}, false)
	if !res.IsSuccess() {
		return nil, fmt.Errorf("%s", firstMessage(res.StdErr, "Unable to run git blame on file."))
	}

	rawLines := strings.Split(strings.ReplaceAll(res.StdOut, "\r\n", "\n"), "\n")
	var out []models.BlameLine

	var curHash, curAuthor, curSummary, curDate string
	curLineNo := 0
	prevHash := ""

	for i := 0; i < len(rawLines); i++ {
		line := rawLines[i]
		if line == "" {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) >= 3 && len(fields[0]) == 40 && isHexHash(fields[0]) {
			curHash = fields[0]
			curLineNo, _ = strconv.Atoi(fields[2])
			continue
		}

		switch {
		case strings.HasPrefix(line, "author "):
			curAuthor = strings.TrimSpace(strings.TrimPrefix(line, "author "))
		case strings.HasPrefix(line, "author-time "):
			tsStr := strings.TrimSpace(strings.TrimPrefix(line, "author-time "))
			if ts, err := strconv.ParseInt(tsStr, 10, 64); err == nil {
				curDate = time.Unix(ts, 0).Format("2006-01-02")
			}
		case strings.HasPrefix(line, "summary "):
			curSummary = strings.TrimSpace(strings.TrimPrefix(line, "summary "))
		case strings.HasPrefix(line, "\t"):
			shortH := curHash
			if len(shortH) >= 7 {
				shortH = shortH[:7]
			}
			out = append(out, models.BlameLine{
				LineNo:       curLineNo,
				Hash:         curHash,
				ShortHash:    shortH,
				Author:       curAuthor,
				DateText:     curDate,
				Summary:      curSummary,
				Content:      line[1:],
				IsGroupStart: curHash != prevHash,
			})
			prevHash = curHash
		}
	}

	return out, nil
}

func isHexHash(s string) bool {
	for i := 0; i < len(s); i++ {
		c := s[i]
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')) {
			return false
		}
	}
	return true
}

func (s *Service) ReadRemoteWebInfo(ctx context.Context, root string, remotes map[string]struct{}) models.RemoteWebInfo {
	if len(remotes) == 0 {
		return models.RemoteWebInfo{}
	}
	primary := primaryRemoteName(remotes)
	res := s.git.Run(ctx, root, []string{"remote", "get-url", primary}, true)
	if !res.IsSuccess() {
		return models.RemoteWebInfo{}
	}
	return ParseRemoteWebURL(strings.TrimSpace(res.StdOut))
}

func ParseRemoteWebURL(rawURL string) models.RemoteWebInfo {
	u := strings.TrimSpace(rawURL)
	if u == "" {
		return models.RemoteWebInfo{}
	}

	var host, repoPath string
	if strings.HasPrefix(u, "git@") {
		rest := strings.TrimPrefix(u, "git@")
		if colon := strings.IndexByte(rest, ':'); colon > 0 {
			host = rest[:colon]
			repoPath = rest[colon+1:]
		}
	} else if strings.HasPrefix(u, "http://") || strings.HasPrefix(u, "https://") || strings.HasPrefix(u, "ssh://") {
		if parsed, err := url.Parse(u); err == nil && parsed.Host != "" {
			host = parsed.Hostname()
			repoPath = strings.TrimPrefix(parsed.Path, "/")
		}
	}

	if host == "" || repoPath == "" {
		return models.RemoteWebInfo{}
	}

	repoPath = strings.TrimSuffix(repoPath, ".git")
	repoPath = strings.TrimSuffix(repoPath, "/")
	lowerHost := strings.ToLower(host)

	provider := "generic"
	providerName := "Remote"
	switch {
	case strings.Contains(lowerHost, "github"):
		provider = "github"
		providerName = "GitHub"
	case strings.Contains(lowerHost, "gitlab"):
		provider = "gitlab"
		providerName = "GitLab"
	case strings.Contains(lowerHost, "bitbucket"):
		provider = "bitbucket"
		providerName = "Bitbucket"
	case strings.Contains(lowerHost, "dev.azure.com") || strings.Contains(lowerHost, "visualstudio.com"):
		provider = "azure"
		providerName = "Azure DevOps"
	}

	return models.RemoteWebInfo{
		HasWebURL:    true,
		Provider:     provider,
		ProviderName: providerName,
		WebBaseURL:   fmt.Sprintf("https://%s/%s", host, repoPath),
	}
}

func BuildCommitWebURL(info models.RemoteWebInfo, sha string) string {
	if !info.HasWebURL || sha == "" {
		return ""
	}
	switch info.Provider {
	case "gitlab":
		return fmt.Sprintf("%s/-/commit/%s", info.WebBaseURL, sha)
	case "bitbucket":
		return fmt.Sprintf("%s/commits/%s", info.WebBaseURL, sha)
	default:
		return fmt.Sprintf("%s/commit/%s", info.WebBaseURL, sha)
	}
}

func BuildBranchPRWebURL(info models.RemoteWebInfo, branchName string) string {
	if !info.HasWebURL || branchName == "" {
		return ""
	}
	clean := branchName
	if idx := strings.IndexByte(clean, '/'); idx > 0 && strings.HasPrefix(clean, "origin/") {
		clean = clean[idx+1:]
	}
	segments := strings.Split(clean, "/")
	for i, seg := range segments {
		segments[i] = url.PathEscape(seg)
	}
	escapedPath := strings.Join(segments, "/")
	switch info.Provider {
	case "gitlab":
		return fmt.Sprintf("%s/-/merge_requests/new?merge_request[source_branch]=%s", info.WebBaseURL, url.QueryEscape(clean))
	case "bitbucket":
		return fmt.Sprintf("%s/pull-requests/new?source=%s", info.WebBaseURL, url.QueryEscape(clean))
	default:
		return fmt.Sprintf("%s/compare/%s?expand=1", info.WebBaseURL, escapedPath)
	}
}
