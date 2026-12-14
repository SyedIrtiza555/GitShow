package git

import (
	"context"
	"fmt"
	"strings"

	"gitgraph/internal/models"
)

func shortRef(sha string) string {
	s := strings.TrimSpace(sha)
	if len(s) > 7 {
		return s[:7]
	}
	return s
}

func (s *Service) ForceCreateBranch(ctx context.Context, repoPath, branchName, startPoint string, force bool) models.ActionResult {
	name := strings.TrimSpace(branchName)
	if name == "" {
		return models.ActionResult{Ok: false, Message: "Branch name cannot be empty."}
	}

	// Check if branch already exists
	exists := s.CheckBranchExists(ctx, repoPath, name)
	if exists {
		// Auto-rename by appending a number
		newName := name
		counter := 1
		for {
			newName = fmt.Sprintf("%s (%d)", name, counter)
			exists := s.CheckBranchExists(ctx, repoPath, newName)
			if !exists {
				break
			}
			counter++
		}
		name = newName
	}

	// Check if start point is valid
	if startPoint != "" {
		startExists := s.CheckBranchExists(ctx, repoPath, startPoint)
		if !startExists {
			return models.ActionResult{Ok: false, Message: fmt.Sprintf("Start point '%s' does not exist.", startPoint)}
		}
	}

	// Create the branch
	var args []string
	if force {
		args = []string{"checkout", "-f", name}
	} else {
		args = []string{"checkout", "-b", name}
	}
	if startPoint != "" {
		args = append(args, startPoint)
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		var msg string
		if force {
			msg = fmt.Sprintf("Branch '%s' created (force).", name)
		} else {
			msg = fmt.Sprintf("Branch '%s' created.", name)
		}
		return models.ActionResult{
			Ok:      true,
			Message: msg,
			Command: res.FormattedCommand,
		}
	}

	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to create branch."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) CheckBranchExists(ctx context.Context, repoPath, branchName string) bool {
	// Check if branch exists locally
	res := s.git.Run(ctx, repoPath, []string{"show-ref", "--verify", "--quiet", "refs/heads/" + branchName}, true)
	if res.IsSuccess() {
		return true
	}

	// Check if branch exists remotely
	res = s.git.Run(ctx, repoPath, []string{"show-ref", "--verify", "--quiet", "refs/remotes/origin/" + branchName}, true)
	if res.IsSuccess() {
		return true
	}

	return false
}

func (s *Service) Checkout(ctx context.Context, repoPath, targetRefOrSha string) models.ActionResult {
	cleanRef := strings.TrimSpace(targetRefOrSha)
	if cleanRef == "" {
		return models.ActionResult{Ok: false, Message: "Target branch or commit cannot be empty."}
	}

	remotes := s.readRemotesSet(ctx, repoPath)
	if slashIdx := strings.IndexByte(cleanRef, '/'); slashIdx > 0 {
		prefix := cleanRef[:slashIdx]
		if _, isRemote := remotes[prefix]; isRemote && !strings.HasSuffix(cleanRef, "/HEAD") {
			localName := cleanRef[slashIdx+1:]
			localCheck := s.git.Run(ctx, repoPath, []string{"show-ref", "--verify", "--quiet", "refs/heads/" + localName}, true)
			var checkoutArgs []string
			if localCheck.IsSuccess() {
				checkoutArgs = []string{"checkout", localName}
			} else {
				checkoutArgs = []string{"checkout", "--track", cleanRef}
			}
			trackRes := s.git.Run(ctx, repoPath, checkoutArgs, false)
			if trackRes.IsSuccess() {
				return models.ActionResult{
					Ok:      true,
					Message: fmt.Sprintf("Checked out '%s'.", localName),
					Command: trackRes.FormattedCommand,
				}
			}
			return models.ActionResult{
				Ok:      false,
				Message: firstMessage(trackRes.StdErr, "Checkout failed."),
				Command: trackRes.FormattedCommand,
			}
		}
	}

	res := s.git.Run(ctx, repoPath, []string{"checkout", cleanRef}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Checked out '%s'.", cleanRef),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Checkout failed."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) CreateBranch(ctx context.Context, repoPath, branchName, startPoint string, checkout bool) models.ActionResult {
	name := strings.TrimSpace(branchName)
	if name == "" {
		return models.ActionResult{Ok: false, Message: "Branch name cannot be empty."}
	}

	var args []string
	if checkout {
		args = []string{"checkout", "-b", name}
	} else {
		args = []string{"branch", name}
	}
	if sp := strings.TrimSpace(startPoint); sp != "" {
		args = append(args, sp)
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		verb := "Created branch"
		if checkout {
			verb = "Created and checked out branch"
		}
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("%s '%s'.", verb, name),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to create branch."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) RenameBranch(ctx context.Context, repoPath, oldName, newName string) models.ActionResult {
	oldClean := strings.TrimSpace(oldName)
	newClean := strings.TrimSpace(newName)
	if oldClean == "" || newClean == "" {
		return models.ActionResult{Ok: false, Message: "Branch names cannot be empty."}
	}

	res := s.git.Run(ctx, repoPath, []string{"branch", "-m", oldClean, newClean}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Renamed branch '%s' to '%s'.", oldClean, newClean),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to rename branch."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) DeleteLocalBranch(ctx context.Context, repoPath, branchName string, force bool) models.ActionResult {
	name := strings.TrimSpace(branchName)
	if name == "" {
		return models.ActionResult{Ok: false, Message: "Branch name cannot be empty."}
	}

	flag := "-d"
	if force {
		flag = "-D"
	}

	res := s.git.Run(ctx, repoPath, []string{"branch", flag, name}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Deleted local branch '%s'.", name),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to delete local branch."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) DeleteRemoteBranch(ctx context.Context, repoPath, remoteRef string) models.ActionResult {
	clean := strings.TrimSpace(remoteRef)
	if clean == "" {
		return models.ActionResult{Ok: false, Message: "Remote branch reference cannot be empty."}
	}

	remotes := s.readRemotesSet(ctx, repoPath)
	remote := primaryRemoteName(remotes)
	branch := clean

	if slashIdx := strings.IndexByte(clean, '/'); slashIdx > 0 {
		prefix := clean[:slashIdx]
		if _, ok := remotes[prefix]; ok {
			remote = prefix
			branch = clean[slashIdx+1:]
		}
	}

	if remote == "" {
		return models.ActionResult{Ok: false, Message: "No remote configured."}
	}

	res := s.git.Run(ctx, repoPath, []string{"push", remote, "--delete", branch}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Deleted remote branch '%s/%s'.", remote, branch),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to delete remote branch."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) MergeBranch(ctx context.Context, repoPath, sourceRef string, noFastForward bool) models.ActionResult {
	ref := strings.TrimSpace(sourceRef)
	if ref == "" {
		return models.ActionResult{Ok: false, Message: "Merge source reference cannot be empty."}
	}

	args := []string{"merge"}
	if noFastForward {
		args = append(args, "--no-ff")
	}
	args = append(args, ref)

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Merged '%s' into current HEAD.", ref),
			Command: res.FormattedCommand,
		}
	}
	combined := res.StdErr
	if strings.TrimSpace(combined) == "" {
		combined = res.StdOut
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(combined, "Merge encountered conflicts or failed."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) RebaseOnto(ctx context.Context, repoPath, targetRef string) models.ActionResult {
	ref := strings.TrimSpace(targetRef)
	if ref == "" {
		return models.ActionResult{Ok: false, Message: "Rebase target cannot be empty."}
	}

	res := s.git.Run(ctx, repoPath, []string{"rebase", ref}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Rebased current branch onto '%s'.", ref),
			Command: res.FormattedCommand,
		}
	}
	combined := res.StdErr
	if strings.TrimSpace(combined) == "" {
		combined = res.StdOut
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(combined, "Rebase encountered conflicts or failed."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) ResetBranch(ctx context.Context, repoPath, targetSha, mode string) models.ActionResult {
	sha := strings.TrimSpace(targetSha)
	if sha == "" {
		return models.ActionResult{Ok: false, Message: "Target commit SHA cannot be empty."}
	}

	var flag string
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "soft":
		flag = "--soft"
	case "mixed", "":
		flag = "--mixed"
	case "hard":
		flag = "--hard"
	default:
		return models.ActionResult{Ok: false, Message: fmt.Sprintf("Unsupported reset mode '%s'.", mode)}
	}

	res := s.git.Run(ctx, repoPath, []string{"reset", flag, sha}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Reset HEAD (%s) to %s.", flag, shortRef(sha)),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Git reset failed."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) RevertCommit(ctx context.Context, repoPath, targetSha string, isMergeCommit, noCommit bool) models.ActionResult {
	sha := strings.TrimSpace(targetSha)
	if sha == "" {
		return models.ActionResult{Ok: false, Message: "Target commit SHA cannot be empty."}
	}

	args := []string{"revert"}
	if isMergeCommit {
		args = append(args, "-m", "1")
	}
	if noCommit {
		args = append(args, "--no-commit")
	} else {
		args = append(args, "--no-edit")
	}
	args = append(args, sha)

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		if noCommit {
			return models.ActionResult{
				Ok:      true,
				Message: fmt.Sprintf("Staged revert of %s without committing.", shortRef(sha)),
				Command: res.FormattedCommand,
			}
		}
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Reverted commit %s.", shortRef(sha)),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Revert encountered conflicts or failed."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) CherryPick(ctx context.Context, repoPath, targetSha string, noCommit bool) models.ActionResult {
	sha := strings.TrimSpace(targetSha)
	if sha == "" {
		return models.ActionResult{Ok: false, Message: "Target commit SHA cannot be empty."}
	}

	args := []string{"cherry-pick"}
	if noCommit {
		args = append(args, "--no-commit")
	}
	args = append(args, sha)

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		if noCommit {
			return models.ActionResult{
				Ok:      true,
				Message: fmt.Sprintf("Applied %s to working tree without committing.", shortRef(sha)),
				Command: res.FormattedCommand,
			}
		}
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Cherry-picked %s onto HEAD.", shortRef(sha)),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Cherry-pick encountered conflicts or failed."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) CreateTag(ctx context.Context, repoPath, tagName, targetSha, message string, pushToRemote bool) models.ActionResult {
	name := strings.TrimSpace(tagName)
	sha := strings.TrimSpace(targetSha)
	msg := strings.TrimSpace(message)
	if name == "" {
		return models.ActionResult{Ok: false, Message: "Tag name cannot be empty."}
	}

	var args []string
	if msg != "" {
		args = []string{"tag", "-a", name, "-m", msg}
	} else {
		args = []string{"tag", name}
	}
	if sha != "" {
		args = append(args, sha)
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if !res.IsSuccess() {
		return models.ActionResult{
			Ok:      false,
			Message: firstMessage(res.StdErr, "Failed to create tag."),
			Command: res.FormattedCommand,
		}
	}

	if pushToRemote {
		pushRes := s.PushTag(ctx, repoPath, name)
		if !pushRes.Ok {
			return models.ActionResult{
				Ok:      false,
				Message: fmt.Sprintf("Created local tag '%s', but push failed: %s", name, pushRes.Message),
				Command: pushRes.Command,
			}
		}
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Created and pushed tag '%s'.", name),
			Command: pushRes.Command,
		}
	}

	return models.ActionResult{
		Ok:      true,
		Message: fmt.Sprintf("Created tag '%s' at %s.", name, shortRef(sha)),
		Command: res.FormattedCommand,
	}
}

func (s *Service) PushTag(ctx context.Context, repoPath, tagName string) models.ActionResult {
	name := strings.TrimSpace(strings.TrimPrefix(tagName, "refs/tags/"))
	if name == "" {
		return models.ActionResult{Ok: false, Message: "Tag name cannot be empty."}
	}

	remotes := s.readRemotesSet(ctx, repoPath)
	remote := primaryRemoteName(remotes)
	if remote == "" {
		return models.ActionResult{Ok: false, Message: "No remote configured to push tag."}
	}

	res := s.git.Run(ctx, repoPath, []string{"push", remote, "refs/tags/" + name}, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Pushed tag '%s' to '%s'.", name, remote),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to push tag."),
		Command: res.FormattedCommand,
	}
}

func (s *Service) DeleteTag(ctx context.Context, repoPath, tagName string, deleteRemote bool) models.ActionResult {
	name := strings.TrimSpace(strings.TrimPrefix(tagName, "refs/tags/"))
	if name == "" {
		return models.ActionResult{Ok: false, Message: "Tag name cannot be empty."}
	}

	res := s.git.Run(ctx, repoPath, []string{"tag", "-d", name}, false)
	if !res.IsSuccess() {
		return models.ActionResult{
			Ok:      false,
			Message: firstMessage(res.StdErr, "Failed to delete local tag."),
			Command: res.FormattedCommand,
		}
	}

	if deleteRemote {
		remotes := s.readRemotesSet(ctx, repoPath)
		remote := primaryRemoteName(remotes)
		if remote != "" {
			remRes := s.git.Run(ctx, repoPath, []string{"push", remote, ":refs/tags/" + name}, false)
			if !remRes.IsSuccess() {
				return models.ActionResult{
					Ok:      false,
					Message: fmt.Sprintf("Deleted local tag '%s', but remote delete failed: %s", name, firstMessage(remRes.StdErr, "remote push failed")),
					Command: remRes.FormattedCommand,
				}
			}
			return models.ActionResult{
				Ok:      true,
				Message: fmt.Sprintf("Deleted tag '%s' locally and from '%s'.", name, remote),
				Command: remRes.FormattedCommand,
			}
		}
	}

	return models.ActionResult{
		Ok:      true,
		Message: fmt.Sprintf("Deleted local tag '%s'.", name),
		Command: res.FormattedCommand,
	}
}

func (s *Service) AbortActiveOperation(ctx context.Context, repoPath string) models.ActionResult {
	op := s.ReadOperationState(ctx, repoPath)
	if !op.Active {
		return models.ActionResult{Ok: false, Message: "No active merge, rebase, cherry-pick, or revert in progress."}
	}

	var args []string
	switch op.Kind {
	case models.OperationMerge:
		args = []string{"merge", "--abort"}
	case models.OperationRebase:
		args = []string{"rebase", "--abort"}
	case models.OperationCherryPick:
		args = []string{"cherry-pick", "--abort"}
	case models.OperationRevert:
		args = []string{"revert", "--abort"}
	default:
		return models.ActionResult{Ok: false, Message: "Unsupported operation state."}
	}

	res := s.git.Run(ctx, repoPath, args, false)
	if res.IsSuccess() {
		return models.ActionResult{
			Ok:      true,
			Message: fmt.Sprintf("Aborted %s cleanly.", op.Kind),
			Command: res.FormattedCommand,
		}
	}
	return models.ActionResult{
		Ok:      false,
		Message: firstMessage(res.StdErr, "Failed to abort active Git operation."),
		Command: res.FormattedCommand,
	}
}
