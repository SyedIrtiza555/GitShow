package git

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"

	"gitgraph/internal/graph"
	"gitgraph/internal/models"
)

var (
	versionedBranchRe = regexp.MustCompile(`(?:^|[-/_vV])(\d+\.\d+(?:\.\d+)*)(?:[-._][a-zA-Z0-9]+)?$`)
	aheadRe           = regexp.MustCompile(`(?i)ahead\s+(\d+)`)
	behindRe          = regexp.MustCompile(`(?i)behind\s+(\d+)`)
)

type Service struct {
	git         *Runner
	graphEngine *graph.LayoutEngine
}

func NewService(gitRunner *Runner, graphEngine *graph.LayoutEngine) *Service {
	return &Service{
		git:         gitRunner,
		graphEngine: graphEngine,
	}
}

func (s *Service) Runner() *Runner {
	return s.git
}

func (s *Service) ResolveRepositoryRoot(ctx context.Context, candidatePath string) string {
	clean := strings.TrimSpace(strings.Trim(candidatePath, `"`))
	if clean == "" {
		return ""
	}

	dir := clean
	info, err := os.Stat(clean)
	if err != nil {
		return ""
	}
	if !info.IsDir() {
		dir = filepath.Dir(clean)
	}

	res := s.git.Run(ctx, dir, []string{"rev-parse", "--show-toplevel"}, true)
	if !res.IsSuccess() || strings.TrimSpace(res.StdOut) == "" {
		return ""
	}

	normalized := filepath.FromSlash(strings.TrimSpace(res.StdOut))
	abs, err := filepath.Abs(normalized)
	if err != nil {
		return filepath.Clean(normalized)
	}
	return abs
}

func (s *Service) SetUpstreamBranch(ctx context.Context, repoPath, branchName string) models.ActionResult {
	// First check if the branch exists
	exists := s.CheckBranchExists(ctx, repoPath, branchName)
	if !exists {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Branch '%s' does not exist.", branchName)}
	}

	// Get the remote name (use origin by default)
	remotes := s.readRemotesSet(ctx, repoPath)
	if len(remotes) == 0 {
		return models.ActionResult{Ok: false, Message: "No remote configured. Add a remote before setting upstream."}
	}

	remote := "origin"
	if _, ok := remotes["origin"]; !ok {
		// Get first key from map
		for k := range remotes {
			remote = k
			break
		}
	}

	// Set upstream tracking
	args := []string{"push", "-u", remote, branchName}
	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Set upstream '%s' for branch '%s'.", remote, branchName),
			Command: res.FormattedCommand,
		}
	}

	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to set upstream branch."),
		Command: res.FormattedCommand,
	}
}

// GetBranchRefs lists all local and remote branch refs for a repository
func (s *Service) GetBranchRefs(ctx context.Context, repoPath string) (map[string]string, error) {
	// Get all refs
	res := s.git.Run(ctx, repoPath, []string{"show-ref"}, true)
	if !res.IsSuccess() {
		return nil, fmt.Errorf("failed to show refs: %s", firstMessage(res.StdErr, "git show-ref failed"))
	}

	refs := make(map[string]string)
	lines := splitLines(res.StdOut)
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		// Format: <sha> <ref>
		parts := strings.SplitN(line, " ", 2)
		if len(parts) == 2 {
			sha := strings.TrimSpace(parts[0])
			ref := strings.TrimSpace(parts[1])
			// Extract branch name from ref
			branchName := ref
			if strings.HasPrefix(ref, "refs/heads/") {
				branchName = ref[len("refs/heads/"):]
			} else if strings.HasPrefix(ref, "refs/remotes/") {
				// For remote branches, extract the remote and branch
				remotePart := ref[len("refs/remotes/"):]
				slashIdx := strings.Index(remotePart, "/")
				if slashIdx > 0 {
					remote := remotePart[:slashIdx]
					branch := remotePart[slashIdx+1:]
					// Combine remote and branch as "remote/branch"
					branchName = remote + "/" + branch
				}
			}
			refs[branchName] = sha
		}
	}

	return refs, nil
}

func (s *Service) InitializeRepository(ctx context.Context, folderPath string) models.ActionResult {
	clean := strings.TrimSpace(folderPath)
	if clean == "" {
		return models.ActionResult{Ok: false, Message: "Folder path cannot be empty."}
	}
	if err := os.MkdirAll(clean, 0o755); err != nil {
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Failed to create folder: %v", err)}
	}

	res := s.git.Run(ctx, clean, []string{"init", "-b", "main"}, false)
	if !res.IsSuccess() {
		res = s.git.Run(ctx, clean, []string{"init"}, false)
	}
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: "Initialized new Git repository.",
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to initialize Git repository."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) LoadSnapshot(ctx context.Context, repoPath string, commitDepthLimit int) (models.RepoSnapshot, error) {
	root := s.ResolveRepositoryRoot(ctx, repoPath)
	if root == "" {
		return models.RepoSnapshot{}, fmt.Errorf("'%s' is not a Git repository", repoPath)
	}

	repoName := filepath.Base(strings.TrimRight(root, `/\`))
	if strings.TrimSpace(repoName) == "" || repoName == "." {
		repoName = root
	}

	var (
		wg        sync.WaitGroup
		head      models.HeadInfo
		remotes   map[string]struct{}
		workspace models.WorkspaceHealth
		branches  []models.BranchHealthItem
		opState   models.OperationState
		stashes   []models.StashEntry
		worktrees []models.WorktreeItem
	)

	wg.Add(7)
	go func() {
		defer wg.Done()
		head = s.readHeadInfo(ctx, root)
	}()
	go func() {
		defer wg.Done()
		remotes = s.readRemotesSet(ctx, root)
	}()
	go func() {
		defer wg.Done()
		workspace = s.readWorkspaceHealth(ctx, root)
	}()
	go func() {
		defer wg.Done()
		branches = s.readBranches(ctx, root)
	}()
	go func() {
		defer wg.Done()
		opState = s.ReadOperationState(ctx, root)
	}()
	go func() {
		defer wg.Done()
		stashes = s.ReadStashes(ctx, root)
	}()
	go func() {
		defer wg.Done()
		worktrees = s.ReadWorktrees(ctx, root)
	}()
	wg.Wait()

	remoteList := make([]string, 0, len(remotes))
	for r := range remotes {
		remoteList = append(remoteList, r)
	}
	sort.Strings(remoteList)

	var (
		wg2           sync.WaitGroup
		remoteDefault string
		remoteWeb     models.RemoteWebInfo
		unpushedSet   map[string]struct{}
	)
	wg2.Add(3)
	go func() {
		defer wg2.Done()
		remoteDefault = s.readRemoteDefault(ctx, root, remotes)
	}()
	go func() {
		defer wg2.Done()
		remoteWeb = s.ReadRemoteWebInfo(ctx, root, remotes)
	}()
	go func() {
		defer wg2.Done()
		unpushedSet = s.readUnpushedCommitSet(ctx, root, remotes, head.IsUnborn)
	}()
	wg2.Wait()

	release := s.detectReleaseInfo(ctx, root, remoteDefault, head.IsUnborn, remotes)
	commits := s.readCommits(ctx, root, commitDepthLimit, head, remotes, stashes, unpushedSet)
	maxGraphWidth := s.graphEngine.ComputeLayout(commits)
	swimlaneCols := s.graphEngine.ComputeSwimlanes(commits, branches)

	return models.RepoSnapshot{
		RepoPath:        root,
		RepoName:        repoName,
		Head:            head,
		RemoteDefault:   remoteDefault,
		RemoteWeb:       remoteWeb,
		Release:         release,
		Workspace:       workspace,
		Operation:       opState,
		Branches:        branches,
		Stashes:         stashes,
		Worktrees:       worktrees,
		Remotes:         remoteList,
		Commits:         commits,
		SwimlaneColumns: swimlaneCols,
		MaxGraphWidth:   maxGraphWidth,
	}, nil
}

func (s *Service) readUnpushedCommitSet(ctx context.Context, root string, remotes map[string]struct{}, isUnborn bool) map[string]struct{} {
	out := make(map[string]struct{})
	if isUnborn {
		return out
	}
	if len(remotes) == 0 {
		res := s.git.Run(ctx, root, []string{"rev-list", "--all"}, true)
		if res.IsSuccess() {
			for _, line := range splitLines(res.StdOut) {
				out[strings.TrimSpace(line)] = struct{}{}
			}
		}
		return out
	}

	res := s.git.Run(ctx, root, []string{"rev-list", "--branches", "--not", "--remotes"}, true)
	if res.IsSuccess() {
		for _, line := range splitLines(res.StdOut) {
			out[strings.TrimSpace(line)] = struct{}{}
		}
	}
	return out
}

func (s *Service) ReadOperationState(ctx context.Context, root string) models.OperationState {
	res := s.git.Run(ctx, root, []string{"rev-parse", "--git-dir"}, true)
	if !res.IsSuccess() {
		return models.OperationState{Kind: models.OperationNone, Active: false}
	}
	gitDir := filepath.FromSlash(strings.TrimSpace(res.StdOut))
	if !filepath.IsAbs(gitDir) {
		gitDir = filepath.Join(root, gitDir)
	}

	exists := func(rel string) bool {
		_, err := os.Stat(filepath.Join(gitDir, rel))
		return err == nil
	}

	switch {
	case exists("rebase-merge") || exists("rebase-apply"):
		return models.OperationState{
			Kind:   models.OperationRebase,
			Active: true,
			Label:  "Rebase in progress — resolve conflicts, continue, or abort",
		}
	case exists("MERGE_HEAD"):
		return models.OperationState{
			Kind:   models.OperationMerge,
			Active: true,
			Label:  "Merge in progress — resolve conflicts, continue, or abort",
		}
	case exists("CHERRY_PICK_HEAD"):
		return models.OperationState{
			Kind:   models.OperationCherryPick,
			Active: true,
			Label:  "Cherry-pick in progress — resolve conflicts, continue, or abort",
		}
	case exists("REVERT_HEAD"):
		return models.OperationState{
			Kind:   models.OperationRevert,
			Active: true,
			Label:  "Revert in progress — resolve conflicts, continue, or abort",
		}
	default:
		return models.OperationState{Kind: models.OperationNone, Active: false}
	}
}

func (s *Service) readHeadInfo(ctx context.Context, root string) models.HeadInfo {
	var wg sync.WaitGroup
	var symRes, shaRes ProcessResult
	wg.Add(2)
	go func() {
		defer wg.Done()
		symRes = s.git.Run(ctx, root, []string{"symbolic-ref", "-q", "--short", "HEAD"}, false)
	}()
	go func() {
		defer wg.Done()
		shaRes = s.git.Run(ctx, root, []string{"rev-parse", "--verify", "-q", "HEAD"}, false)
	}()
	wg.Wait()

	fullSha := ""
	if shaRes.IsSuccess() {
		fullSha = strings.TrimSpace(shaRes.StdOut)
	}
	shortSha := fullSha
	if len(shortSha) >= 7 {
		shortSha = shortSha[:7]
	}

	if symRes.IsSuccess() && strings.TrimSpace(symRes.StdOut) != "" {
		branch := strings.TrimSpace(symRes.StdOut)
		if fullSha == "" {
			return models.NewHeadInfo(false, true, branch, "unborn", "")
		}
		return models.NewHeadInfo(false, false, branch, shortSha, fullSha)
	}

	if fullSha != "" {
		return models.NewHeadInfo(true, false, shortSha, shortSha, fullSha)
	}

	return models.NewHeadInfo(false, true, "main", "unborn", "")
}

func (s *Service) readRemotesSet(ctx context.Context, root string) map[string]struct{} {
	res := s.git.Run(ctx, root, []string{"remote"}, true)
	out := make(map[string]struct{})
	if !res.IsSuccess() {
		return out
	}
	for _, line := range splitLines(res.StdOut) {
		if trimmed := strings.TrimSpace(line); trimmed != "" {
			out[trimmed] = struct{}{}
		}
	}
	return out
}

func primaryRemoteName(remotes map[string]struct{}) string {
	if len(remotes) == 0 {
		return ""
	}
	if _, ok := remotes["origin"]; ok {
		return "origin"
	}
	names := make([]string, 0, len(remotes))
	for k := range remotes {
		names = append(names, k)
	}
	sort.Strings(names)
	return names[0]
}

func (s *Service) readRemoteDefault(ctx context.Context, root string, remotes map[string]struct{}) string {
	if len(remotes) == 0 {
		return "No remote"
	}
	primary := primaryRemoteName(remotes)
	sym := s.git.Run(ctx, root, []string{"symbolic-ref", "-q", "--short", fmt.Sprintf("refs/remotes/%s/HEAD", primary)}, false)
	if sym.IsSuccess() && strings.TrimSpace(sym.StdOut) != "" {
		return strings.TrimSpace(sym.StdOut)
	}

	refsRes := s.git.Run(ctx, root, []string{"for-each-ref", "--format=%(refname:short)", fmt.Sprintf("refs/remotes/%s", primary)}, true)
	if refsRes.IsSuccess() {
		var remoteBranches []string
		branchSet := make(map[string]struct{})
		for _, line := range splitLines(refsRes.StdOut) {
			trimmed := strings.TrimSpace(line)
			if trimmed == "" || strings.HasSuffix(trimmed, "/HEAD") {
				continue
			}
			remoteBranches = append(remoteBranches, trimmed)
			branchSet[trimmed] = struct{}{}
		}
		for _, candidate := range []string{"main", "master", "trunk", "develop"} {
			full := primary + "/" + candidate
			if _, ok := branchSet[full]; ok {
				return full
			}
		}
		if len(remoteBranches) > 0 {
			return remoteBranches[0]
		}
	}

	return fmt.Sprintf("%s/HEAD (unset)", primary)
}

func (s *Service) detectReleaseInfo(ctx context.Context, root, remoteDefault string, isUnborn bool, remotes map[string]struct{}) models.ReleaseInfo {
	if isUnborn {
		return models.NewReleaseInfo(models.ReleaseNone, "No releases", nil, "Repository has no commits yet")
	}

	hasValidTarget := strings.TrimSpace(remoteDefault) != "" &&
		!strings.HasPrefix(remoteDefault, "No ") &&
		!strings.Contains(remoteDefault, "(unset)")
	comparisonTarget := "HEAD"
	if hasValidTarget {
		comparisonTarget = remoteDefault
	}

	tagRes := s.git.Run(ctx, root, []string{"describe", "--tags", "--abbrev=0"}, false)
	if tagRes.IsSuccess() && strings.TrimSpace(tagRes.StdOut) != "" {
		tagName := strings.TrimSpace(tagRes.StdOut)
		merged := s.checkIsAncestor(ctx, root, "refs/tags/"+tagName, comparisonTarget)
		detail := fmt.Sprintf("Tag not yet in %s", comparisonTarget)
		if merged != nil && *merged {
			detail = fmt.Sprintf("Tag reachable from %s", comparisonTarget)
		}
		return models.NewReleaseInfo(models.ReleaseTag, tagName, merged, detail)
	}

	anyTagRes := s.git.Run(ctx, root, []string{"for-each-ref", "--sort=-creatordate", "--count=1", "--format=%(refname:short)", "refs/tags"}, true)
	if anyTagRes.IsSuccess() && strings.TrimSpace(anyTagRes.StdOut) != "" {
		tagName := strings.TrimSpace(anyTagRes.StdOut)
		merged := s.checkIsAncestor(ctx, root, "refs/tags/"+tagName, comparisonTarget)
		detail := fmt.Sprintf("Latest repo tag (outside %s)", comparisonTarget)
		if merged != nil && *merged {
			detail = fmt.Sprintf("Latest repo tag (in %s)", comparisonTarget)
		}
		return models.NewReleaseInfo(models.ReleaseTag, tagName, merged, detail)
	}

	branchRefsRes := s.git.Run(ctx, root, []string{"for-each-ref", "--sort=-committerdate", "--format=%(refname:short)", "refs/remotes", "refs/heads"}, true)
	if branchRefsRes.IsSuccess() && strings.TrimSpace(branchRefsRes.StdOut) != "" {
		type candidate struct {
			refName  string
			isRemote bool
			ver      [4]int
		}
		var candidates []candidate
		for _, line := range splitLines(branchRefsRes.StdOut) {
			refName := strings.TrimSpace(line)
			if refName == "" || strings.HasSuffix(refName, "/HEAD") {
				continue
			}
			ok, isRemote, ver := tryParseVersionedBranch(refName, remotes)
			if ok {
				candidates = append(candidates, candidate{refName: refName, isRemote: isRemote, ver: ver})
			}
		}

		sort.SliceStable(candidates, func(i, j int) bool {
			if candidates[i].isRemote != candidates[j].isRemote {
				return candidates[i].isRemote
			}
			for k := 0; k < 4; k++ {
				if candidates[i].ver[k] != candidates[j].ver[k] {
					return candidates[i].ver[k] > candidates[j].ver[k]
				}
			}
			return false
		})

		if len(candidates) > 0 {
			best := candidates[0].refName
			merged := s.checkIsAncestor(ctx, root, best, comparisonTarget)
			detail := fmt.Sprintf("Milestone branch not yet merged into %s", comparisonTarget)
			if merged != nil && *merged {
				detail = fmt.Sprintf("Milestone branch merged into %s", comparisonTarget)
			}
			return models.NewReleaseInfo(models.ReleaseVersionedBranch, best, merged, detail)
		}
	}

	return models.NewReleaseInfo(models.ReleaseNone, "No tags / releases", nil, "No Git tags or versioned branches detected")
}

func tryParseVersionedBranch(refName string, remotes map[string]struct{}) (bool, bool, [4]int) {
	shortBranch := refName
	isRemote := false
	if idx := strings.IndexByte(refName, '/'); idx > 0 {
		prefix := refName[:idx]
		if _, ok := remotes[prefix]; ok {
			isRemote = true
			shortBranch = refName[idx+1:]
		}
	}

	if m := versionedBranchRe.FindStringSubmatch(shortBranch); len(m) > 1 {
		return true, isRemote, normalizeVersion(m[1])
	}

	lower := strings.ToLower(shortBranch)
	if strings.HasPrefix(lower, "release/") || strings.HasPrefix(lower, "release-") || strings.HasPrefix(lower, "rel/") {
		return true, isRemote, [4]int{0, 0, 0, 0}
	}

	return false, isRemote, [4]int{}
}

func normalizeVersion(raw string) [4]int {
	var out [4]int
	parts := strings.FieldsFunc(raw, func(r rune) bool {
		return r == '.' || r == '-' || r == '_'
	})
	for i := 0; i < len(parts) && i < 4; i++ {
		if n, err := strconv.Atoi(parts[i]); err == nil {
			out[i] = n
		}
	}
	return out
}

func (s *Service) checkIsAncestor(ctx context.Context, root, ancestorRef, descendantRef string) *bool {
	res := s.git.Run(ctx, root, []string{"merge-base", "--is-ancestor", ancestorRef, descendantRef}, true)
	switch res.ExitCode {
	case 0:
		v := true
		return &v
	case 1:
		v := false
		return &v
	default:
		return nil
	}
}

func (s *Service) readWorkspaceHealth(ctx context.Context, root string) models.WorkspaceHealth {
	res := s.git.Run(ctx, root, []string{"-c", "core.quotepath=false", "status", "--porcelain=v1", "-z", "-uall"}, false)
	if !res.IsSuccess() || res.StdOut == "" {
		return models.WorkspaceHealth{
			IsClean:     true,
			SummaryText: "Clean · All Committed",
			Files:       []models.ChangedFileEntry{},
		}
	}

	rawTokens := strings.Split(res.StdOut, "\x00")
	files := make([]models.ChangedFileEntry, 0, len(rawTokens))
	uncommitted := 0
	untracked := 0
	stagedCount := 0
	unstagedCount := 0
	conflictedCount := 0

	for i := 0; i < len(rawTokens); i++ {
		entry := rawTokens[i]
		if len(entry) < 4 {
			continue
		}
		xy := entry[:2]
		path := entry[3:]
		rawPath := path

		if xy == "!!" {
			continue
		}

		if xy[0] == 'R' || xy[0] == 'C' || xy[1] == 'R' || xy[1] == 'C' {
			if i+1 < len(rawTokens) && rawTokens[i+1] != "" {
				i++
				origPath := rawTokens[i]
				path = origPath + " → " + rawPath
			}
		}

		isConflict := strings.ContainsRune(xy, 'U') || xy == "AA" || xy == "DD"
		if isConflict {
			conflictedCount++
		}

		if xy == "??" {
			untracked++
			unstagedCount++
			files = append(files, models.ChangedFileEntry{
				StatusCode:     "??",
				IndexStatus:    " ",
				WorktreeStatus: "?",
				FilePath:       path,
				RawPath:        rawPath,
				StatusLabel:    "Untracked",
				IsUntracked:    true,
				HasStaged:      false,
				HasUnstaged:    true,
				IsConflicted:   false,
			})
			continue
		}

		uncommitted++
		idxChar := string(xy[0])
		wtChar := string(xy[1])
		hasStaged := !isConflict && xy[0] != ' ' && xy[0] != '?'
		hasUnstaged := isConflict || (xy[1] != ' ' && xy[1] != '?')
		if hasStaged {
			stagedCount++
		}
		if hasUnstaged {
			unstagedCount++
		}

		files = append(files, models.ChangedFileEntry{
			StatusCode:     strings.TrimSpace(xy),
			IndexStatus:    idxChar,
			WorktreeStatus: wtChar,
			FilePath:       path,
			RawPath:        rawPath,
			StatusLabel:    describeStatus(xy),
			IsUntracked:    false,
			HasStaged:      hasStaged,
			HasUnstaged:    hasUnstaged,
			IsConflicted:   isConflict,
		})
	}

	isClean := uncommitted == 0 && untracked == 0
	summary := "Clean · All Committed"
	if !isClean {
		parts := make([]string, 0, 3)
		if conflictedCount > 0 {
			parts = append(parts, fmt.Sprintf("%d conflicted", conflictedCount))
		}
		if uncommitted > 0 {
			parts = append(parts, fmt.Sprintf("%d uncommitted", uncommitted))
		}
		if untracked > 0 {
			parts = append(parts, fmt.Sprintf("%d untracked", untracked))
		}
		summary = strings.Join(parts, " · ")
	}

	return models.WorkspaceHealth{
		IsClean:           isClean,
		UncommittedCount:  uncommitted,
		UntrackedCount:    untracked,
		StagedCount:       stagedCount,
		UnstagedCount:     unstagedCount,
		ConflictedCount:   conflictedCount,
		TotalChangedCount: uncommitted + untracked,
		SummaryText:       summary,
		Files:             files,
	}
}

func describeStatus(xy string) string {
	switch {
	case strings.ContainsRune(xy, 'U') || xy == "AA" || xy == "DD":
		return "Conflict"
	case strings.ContainsRune(xy, 'R'):
		return "Renamed"
	case strings.ContainsRune(xy, 'D'):
		return "Deleted"
	case strings.ContainsRune(xy, 'A'):
		return "Added"
	case strings.ContainsRune(xy, 'M'):
		return "Modified"
	default:
		return strings.TrimSpace(xy)
	}
}

func (s *Service) readBranches(ctx context.Context, root string) []models.BranchHealthItem {
	res := s.git.Run(ctx, root, []string{
		"for-each-ref",
		"--sort=-HEAD",
		"--sort=refname:short",
		"--format=%(HEAD)\x1f%(refname:short)\x1f%(upstream:short)\x1f%(upstream:track,nobracket)\x1f%(objectname:short)\x1f%(objectname)",
		"refs/heads",
	}, false)

	if !res.IsSuccess() || strings.TrimSpace(res.StdOut) == "" {
		return []models.BranchHealthItem{}
	}

	lines := splitLines(res.StdOut)
	items := make([]models.BranchHealthItem, 0, len(lines))
	for _, line := range lines {
		parts := strings.Split(line, "\x1f")
		if len(parts) < 5 {
			continue
		}
		isHead := strings.TrimSpace(parts[0]) == "*"
		localName := strings.TrimSpace(parts[1])
		upstream := strings.TrimSpace(parts[2])
		track := strings.TrimSpace(parts[3])
		shortSha := strings.TrimSpace(parts[4])
		fullSha := shortSha
		if len(parts) >= 6 {
			fullSha = strings.TrimSpace(parts[5])
		}

		state, ahead, behind := parseTrackStatus(upstream, track)
		items = append(items, models.BranchHealthItem{
			LocalName:       localName,
			UpstreamName:    upstream,
			State:           state,
			AheadCount:      ahead,
			BehindCount:     behind,
			IsCurrentHead:   isHead,
			ShortSha:        shortSha,
			FullSha:         fullSha,
			StatusPillText:  formatStatusPill(state, ahead, behind),
			UpstreamDisplay: formatUpstreamDisplay(state, upstream, ahead, behind),
			SwimlaneRole:    graph.ClassifyBranchRole(localName),
		})
	}

	sort.SliceStable(items, func(i, j int) bool {
		if items[i].IsCurrentHead != items[j].IsCurrentHead {
			return items[i].IsCurrentHead
		}
		return strings.ToLower(items[i].LocalName) < strings.ToLower(items[j].LocalName)
	})

	return items
}

func parseTrackStatus(upstream, track string) (models.BranchSyncState, int, int) {
	if upstream == "" {
		return models.BranchLocalOnly, 0, 0
	}
	if track == "" {
		return models.BranchSynced, 0, 0
	}
	if strings.Contains(strings.ToLower(track), "gone") {
		return models.BranchGone, 0, 0
	}

	ahead := 0
	behind := 0
	if m := aheadRe.FindStringSubmatch(track); len(m) > 1 {
		ahead, _ = strconv.Atoi(m[1])
	}
	if m := behindRe.FindStringSubmatch(track); len(m) > 1 {
		behind, _ = strconv.Atoi(m[1])
	}

	switch {
	case ahead > 0 && behind > 0:
		return models.BranchDiverged, ahead, behind
	case ahead > 0:
		return models.BranchAhead, ahead, 0
	case behind > 0:
		return models.BranchBehind, 0, behind
	default:
		return models.BranchSynced, 0, 0
	}
}

func formatStatusPill(state models.BranchSyncState, ahead, behind int) string {
	switch state {
	case models.BranchSynced:
		return "Synced"
	case models.BranchAhead:
		return fmt.Sprintf("+%d ahead", ahead)
	case models.BranchBehind:
		return fmt.Sprintf("-%d behind", behind)
	case models.BranchDiverged:
		return fmt.Sprintf("+%d / -%d", ahead, behind)
	case models.BranchLocalOnly:
		return "Local"
	case models.BranchGone:
		return "Gone"
	default:
		return "Unknown"
	}
}

func formatUpstreamDisplay(state models.BranchSyncState, upstream string, ahead, behind int) string {
	switch {
	case state == models.BranchGone:
		return fmt.Sprintf("%s (remote branch deleted)", upstream)
	case state == models.BranchDiverged:
		return fmt.Sprintf("→ %s (%d ahead, %d behind)", upstream, ahead, behind)
	case upstream == "":
		return "Local-only branch"
	default:
		return fmt.Sprintf("→ %s", upstream)
	}
}

func (s *Service) readCommits(
	ctx context.Context,
	root string,
	depthLimit int,
	head models.HeadInfo,
	remotes map[string]struct{},
	stashes []models.StashEntry,
	unpushedSet map[string]struct{},
) []models.CommitNode {
	if head.IsUnborn {
		return []models.CommitNode{}
	}

	args := []string{
		"-c", "core.quotepath=false",
		"log",
		"--exclude=refs/stash",
		"--all",
		"--topo-order",
		"--date=iso-strict",
		"-z",
		"--format=%H\x1f%h\x1f%P\x1f%an\x1f%ae\x1f%ar\x1f%aI\x1f%D\x1f%s",
	}
	if depthLimit > 0 {
		args = append(args, "-n", strconv.Itoa(depthLimit))
	}

	res := s.git.Run(ctx, root, args, false)
	if !res.IsSuccess() || res.StdOut == "" {
		return []models.CommitNode{}
	}

	stashesByBase := make(map[string][]models.StashEntry)
	for _, st := range stashes {
		if st.BaseHash != "" {
			stashesByBase[st.BaseHash] = append(stashesByBase[st.BaseHash], st)
		}
	}

	records := strings.Split(res.StdOut, "\x00")
	commits := make([]models.CommitNode, 0, len(records)+len(stashes))

	for _, raw := range records {
		record := strings.TrimLeft(raw, "\r\n")
		if record == "" {
			continue
		}
		fields := strings.Split(record, "\x1f")
		if len(fields) < 9 {
			continue
		}

		hash := strings.TrimSpace(fields[0])
		shortHash := strings.TrimSpace(fields[1])
		parents := strings.Fields(fields[2])
		if parents == nil {
			parents = []string{}
		}
		authorName := fields[3]
		authorEmail := fields[4]
		relTime := fields[5]
		isoDate := fields[6]
		decorations := fields[7]
		subject := fields[8]

		if anchored, ok := stashesByBase[hash]; ok {
			for _, st := range anchored {
				commits = append(commits, models.CommitNode{
					Hash:          st.Hash,
					ShortHash:     st.ShortHash,
					ParentHashes:  []string{st.BaseHash},
					Subject:       st.Summary,
					AuthorName:    "Stash",
					AuthorEmail:   "",
					RelativeTime:  st.RelativeTime,
					IsoDate:       isoDate,
					Badges:        []models.RefBadge{{Kind: models.RefStash, Label: st.Selector, RawRef: st.Selector}},
					IsHeadCommit:  false,
					IsMergeCommit: false,
					IsStash:       true,
					StashSelector: st.Selector,
					IsUnpushed:    false,
					LaneSpan:      1,
					Rails:         []models.RailSegment{},
					Connectors:    []models.CurveConnector{},
				})
			}
			delete(stashesByBase, hash)
		}

		badges := parseDecorations(decorations, remotes)
		isHeadCommit := strings.EqualFold(hash, head.FullSha)
		if !isHeadCommit {
			for _, b := range badges {
				if b.Kind == models.RefHead {
					isHeadCommit = true
					break
				}
			}
		}
		_, isUnpushed := unpushedSet[hash]

		commits = append(commits, models.CommitNode{
			Hash:          hash,
			ShortHash:     shortHash,
			ParentHashes:  parents,
			Subject:       subject,
			AuthorName:    authorName,
			AuthorEmail:   authorEmail,
			RelativeTime:  relTime,
			IsoDate:       isoDate,
			Badges:        badges,
			IsHeadCommit:  isHeadCommit,
			IsMergeCommit: len(parents) > 1,
			IsUnpushed:    isUnpushed,
			LaneSpan:      1,
			Rails:         []models.RailSegment{},
			Connectors:    []models.CurveConnector{},
		})
	}

	return commits
}

func parseDecorations(raw string, remotes map[string]struct{}) []models.RefBadge {
	if strings.TrimSpace(raw) == "" {
		return []models.RefBadge{}
	}

	parts := strings.Split(raw, ",")
	badges := make([]models.RefBadge, 0, len(parts))
	for _, part := range parts {
		token := strings.TrimSpace(part)
		if token == "" {
			continue
		}

		if strings.HasPrefix(token, "HEAD -> ") {
			target := strings.TrimSpace(strings.TrimPrefix(token, "HEAD -> "))
			badges = append(badges,
				models.RefBadge{Kind: models.RefHead, Label: "HEAD", RawRef: "HEAD", IsDetachedHead: false},
				models.RefBadge{Kind: models.RefLocalBranch, Label: target, RawRef: target},
			)
			continue
		}

		if token == "HEAD" {
			badges = append(badges, models.RefBadge{Kind: models.RefHead, Label: "HEAD (detached)", RawRef: "HEAD", IsDetachedHead: true})
			continue
		}

		if strings.HasPrefix(token, "tag: ") {
			tag := strings.TrimSpace(strings.TrimPrefix(token, "tag: "))
			badges = append(badges, models.RefBadge{Kind: models.RefTag, Label: tag, RawRef: "refs/tags/" + tag})
			continue
		}

		if strings.HasSuffix(token, "/HEAD") || token == "refs/stash" {
			continue
		}

		if slashIdx := strings.IndexByte(token, '/'); slashIdx > 0 {
			if _, ok := remotes[token[:slashIdx]]; ok {
				badges = append(badges, models.RefBadge{Kind: models.RefRemoteBranch, Label: token, RawRef: token})
				continue
			}
		}

		badges = append(badges, models.RefBadge{Kind: models.RefLocalBranch, Label: token, RawRef: token})
	}

	return badges
}

func (s *Service) GetCommitDetails(ctx context.Context, repoPath, commitHash string) (*models.CommitDetails, error) {
	metaRes := s.git.Run(ctx, repoPath, []string{
		"-c", "core.quotepath=false",
		"show", "--no-patch",
		"--format=%H\x1f%h\x1f%an <%ae>\x1f%ad (%ar)\x1f%B",
		"--date=format:%Y-%m-%d %H:%M",
		commitHash,
	}, false)

	if !metaRes.IsSuccess() {
		return nil, fmt.Errorf("%s", firstMessage(metaRes.StdErr, "Unable to read commit details."))
	}

	parts := strings.Split(metaRes.StdOut, "\x1f")
	if len(parts) < 5 {
		return nil, fmt.Errorf("unexpected git show output")
	}

	var wg sync.WaitGroup
	var numstatRes, statRes ProcessResult
	wg.Add(2)
	go func() {
		defer wg.Done()
		numstatRes = s.git.Run(ctx, repoPath, []string{"-c", "core.quotepath=false", "show", "--numstat", "--format=", commitHash}, true)
	}()
	go func() {
		defer wg.Done()
		statRes = s.git.Run(ctx, repoPath, []string{"-c", "core.quotepath=false", "show", "--stat", "--format=", commitHash}, false)
	}()
	wg.Wait()

	files := []models.CommitFileStat{}
	if numstatRes.IsSuccess() {
		for _, line := range splitLines(numstatRes.StdOut) {
			cols := strings.Split(line, "\t")
			if len(cols) < 3 {
				continue
			}
			isBin := cols[0] == "-" || cols[1] == "-"
			adds, _ := strconv.Atoi(cols[0])
			dels, _ := strconv.Atoi(cols[1])
			filePath := strings.Join(cols[2:], "\t")
			pill := fmt.Sprintf("+%d / -%d", adds, dels)
			if isBin {
				pill = "BIN"
			}
			files = append(files, models.CommitFileStat{
				FilePath:   filePath,
				Additions:  adds,
				Deletions:  dels,
				IsBinary:   isBin,
				RawSummary: line,
				ChangePill: pill,
			})
		}
	}

	statLines := splitLines(statRes.StdOut)
	summaryLine := fmt.Sprintf("%d file(s) changed", len(files))
	if len(statLines) > 0 {
		summaryLine = strings.TrimSpace(statLines[len(statLines)-1])
	}

	return &models.CommitDetails{
		Hash:        strings.TrimSpace(parts[0]),
		ShortHash:   strings.TrimSpace(parts[1]),
		Author:      strings.TrimSpace(parts[2]),
		DateText:    strings.TrimSpace(parts[3]),
		FullMessage: strings.TrimSpace(parts[4]),
		StatSummary: summaryLine,
		Files:       files,
	}, nil
}

func (s *Service) GetCommitDiff(ctx context.Context, repoPath, commitHash string, maxLines int) []models.DiffLineItem {
	if maxLines <= 0 {
		maxLines = 900
	}
	res := s.git.Run(ctx, repoPath, []string{"-c", "core.quotepath=false", "show", "--format=", "--patch", "--stat", commitHash}, false)
	if !res.IsSuccess() {
		return []models.DiffLineItem{{
			Text: firstMessage(res.StdErr, "Unable to read commit diff."),
			Kind: models.DiffDeletion,
		}}
	}
	return parseDiffLines(res.StdOut, maxLines)
}

func (s *Service) GetHeadCommitMessage(ctx context.Context, repoPath string) string {
	res := s.git.Run(ctx, repoPath, []string{"log", "-1", "--format=%B", "HEAD"}, true)
	if !res.IsSuccess() {
		return ""
	}
	return strings.TrimSpace(res.StdOut)
}

func parseDiffLines(raw string, maxLines int) []models.DiffLineItem {
	normalized := strings.ReplaceAll(raw, "\r\n", "\n")
	rawLines := strings.Split(normalized, "\n")
	if len(rawLines) > 0 && rawLines[len(rawLines)-1] == "" {
		rawLines = rawLines[:len(rawLines)-1]
	}

	limit := len(rawLines)
	if limit > maxLines {
		limit = maxLines
	}

	items := make([]models.DiffLineItem, 0, limit+1)
	for i := 0; i < limit; i++ {
		line := rawLines[i]
		items = append(items, models.DiffLineItem{
			Text: line,
			Kind: classifyDiffLine(line),
		})
	}

	if len(rawLines) > maxLines {
		items = append(items, models.DiffLineItem{
			Text: fmt.Sprintf("... Diff truncated at %d lines (%d more lines) ...", maxLines, len(rawLines)-maxLines),
			Kind: models.DiffHunk,
		})
	}

	return items
}

func classifyDiffLine(line string) models.DiffLineKind {
	switch {
	case strings.HasPrefix(line, "@@"):
		return models.DiffHunk
	case strings.HasPrefix(line, "diff --git"),
		strings.HasPrefix(line, "index "),
		strings.HasPrefix(line, "--- "),
		strings.HasPrefix(line, "+++ "):
		return models.DiffHeader
	case strings.HasPrefix(line, "+"):
		return models.DiffAddition
	case strings.HasPrefix(line, "-"):
		return models.DiffDeletion
	default:
		return models.DiffContext
	}
}

func (s *Service) FetchAndPrune(ctx context.Context, repoPath string) models.TurnResult {
	remotes := s.readRemotesSet(ctx, repoPath)
	if len(remotes) == 0 {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnWarning,
			Summary: "No remote configured",
			Detail:  "Add an 'origin' remote before fetching.",
		}
	}

	res := s.git.Run(ctx, repoPath, []string{"fetch", "--all", "--prune"}, false)
	if !res.IsSuccess() {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnError,
			Summary: "Fetch failed",
			Detail:  firstMessage(res.StdErr, "git fetch failed."),
		}
	}

	return models.TurnResult{
		Ok:      true,
		Phase:   models.TurnCompleted,
		Summary: "Synced remote refs",
		Detail:  firstMessage(res.StdErr, "All remote tracking branches up to date."),
	}
}

func (s *Service) PullFastForward(ctx context.Context, repoPath string) models.TurnResult {
	res := s.git.Run(ctx, repoPath, []string{"pull", "--ff-only"}, false)
	if !res.IsSuccess() {
		errMsg := firstMessage(res.StdErr, "Pull could not fast-forward.")
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnError,
			Summary: "Pull failed",
			Detail:  errMsg,
		}
	}
	return models.TurnResult{
		Ok:      true,
		Phase:   models.TurnCompleted,
		Summary: "Fast-forwarded cleanly",
		Detail:  firstMessage(res.StdOut, "Up to date."),
	}
}

func (s *Service) StageAllAndCommit(ctx context.Context, repoPath, commitMessage string, amend bool) models.TurnResult {
	msg := strings.TrimSpace(commitMessage)
	if msg == "" {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnWarning,
			Summary: "Commit message required",
			Detail:  "Enter a short commit message first.",
		}
	}

	addRes := s.git.Run(ctx, repoPath, []string{"add", "-A"}, false)
	if !addRes.IsSuccess() {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnError,
			Summary: "Stage failed",
			Detail:  firstMessage(addRes.StdErr, "git add -A failed."),
		}
	}

	return s.CommitStaged(ctx, repoPath, msg, amend)
}

func (s *Service) CommitStaged(ctx context.Context, repoPath, commitMessage string, amend bool) models.TurnResult {
	msg := strings.TrimSpace(commitMessage)
	if msg == "" {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnWarning,
			Summary: "Commit message required",
			Detail:  "Enter a short commit message first.",
		}
	}

	commitArgs := []string{"commit", "-m", msg}
	if amend {
		commitArgs = []string{"commit", "--amend", "-m", msg}
	}

	commitRes := s.git.Run(ctx, repoPath, commitArgs, false)
	if !commitRes.IsSuccess() {
		combined := commitRes.StdErr
		if strings.TrimSpace(combined) == "" {
			combined = commitRes.StdOut
		}
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnError,
			Summary: "Commit failed",
			Detail:  firstMessage(combined, "Nothing staged to commit or hook failed."),
		}
	}

	summary := "Committed staged changes"
	if amend {
		summary = "Amended last commit"
	}
	return models.TurnResult{
		Ok:      true,
		Phase:   models.TurnCompleted,
		Summary: summary,
		Detail:  firstMessage(commitRes.StdOut, "Committed changes."),
	}
}

func (s *Service) PushCurrentBranch(ctx context.Context, repoPath string, currentBranch *models.BranchHealthItem) models.TurnResult {
	remotes := s.readRemotesSet(ctx, repoPath)
	if len(remotes) == 0 {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnWarning,
			Summary: "No remote configured",
			Detail:  "Configure a remote (e.g. origin) before pushing.",
		}
	}

	var args []string
	if currentBranch != nil && currentBranch.State == models.BranchLocalOnly {
		primary := primaryRemoteName(remotes)
		args = []string{"push", "-u", primary, currentBranch.LocalName}
	} else {
		args = []string{"push"}
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if !res.IsSuccess() {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnError,
			Summary: "Push failed",
			Detail:  firstMessage(res.StdErr, "git push failed."),
		}
	}

	return models.TurnResult{
		Ok:      true,
		Phase:   models.TurnCompleted,
		Summary: "Pushed to remote",
		Detail:  firstMessage(res.StdErr, "Pushed to remote."),
	}
}

func (s *Service) ForcePushWithLease(ctx context.Context, repoPath string) models.TurnResult {
	remotes := s.readRemotesSet(ctx, repoPath)
	if len(remotes) == 0 {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnWarning,
			Summary: "No remote configured",
			Detail:  "Configure a remote before force-pushing.",
		}
	}

	res := s.git.Run(ctx, repoPath, []string{"push", "--force-with-lease"}, false)
	if !res.IsSuccess() {
		return models.TurnResult{
			Ok:      false,
			Phase:   models.TurnError,
			Summary: "Force push failed",
			Detail:  firstMessage(res.StdErr, "git push --force-with-lease failed."),
		}
	}

	return models.TurnResult{
		Ok:      true,
		Phase:   models.TurnCompleted,
		Summary: "Force-pushed safely (--force-with-lease)",
		Detail:  firstMessage(res.StdErr, "Remote branch updated."),
	}
}

func splitLines(s string) []string {
	var out []string
	for _, line := range strings.FieldsFunc(s, func(r rune) bool { return r == '\r' || r == '\n' }) {
		if line != "" {
			out = append(out, line)
		}
	}
	return out
}

func firstMessage(raw, fallback string) string {
	for _, line := range splitLines(raw) {
		if trimmed := strings.TrimSpace(line); trimmed != "" {
			return trimmed
		}
	}
	return fallback
}

func firstErrorMessage(raw, fallback string) string {
	for _, line := range splitLines(raw) {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || strings.HasPrefix(trimmed, "Rebasing (") {
			continue
		}
		return trimmed
	}
	return firstMessage(raw, fallback)
}
