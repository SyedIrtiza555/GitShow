package rebase

import (
	"encoding/json"
	"os"
	"strings"
)

const (
	SeqEditorFlag = "--gitgraph-seq-editor"
	MsgEditorFlag = "--gitgraph-msg-editor"
	EnvTodoFile   = "GITGRAPH_REBASE_TODO_FILE"
	EnvMsgsFile   = "GITGRAPH_REBASE_MSGS_FILE"
)

func MaybeHandleEditorInvocation(args []string) (handled bool, exitCode int) {
	if len(args) < 3 {
		return false, 0
	}

	mode := args[1]
	targetPath := args[len(args)-1]

	switch mode {
	case SeqEditorFlag:
		todoSrc := os.Getenv(EnvTodoFile)
		if todoSrc == "" {
			return true, 1
		}
		data, err := os.ReadFile(todoSrc)
		if err != nil {
			return true, 1
		}
		if err := os.WriteFile(targetPath, data, 0o644); err != nil {
			return true, 1
		}
		return true, 0

	case MsgEditorFlag:
		msgsPath := os.Getenv(EnvMsgsFile)
		if msgsPath != "" {
			raw, err := os.ReadFile(msgsPath)
			if err == nil {
				var queue []string
				if json.Unmarshal(raw, &queue) == nil && len(queue) > 0 {
					nextMsg := strings.TrimSpace(queue[0])
					rest := queue[1:]
					if updated, mErr := json.Marshal(rest); mErr == nil {
						_ = os.WriteFile(msgsPath, updated, 0o644)
					}
					if nextMsg != "" {
						if err := os.WriteFile(targetPath, []byte(nextMsg+"\n"), 0o644); err != nil {
							return true, 1
						}
						return true, 0
					}
				}
			}
		}
		existing, err := os.ReadFile(targetPath)
		if err == nil {
			var kept []string
			for _, line := range strings.Split(strings.ReplaceAll(string(existing), "\r\n", "\n"), "\n") {
				if !strings.HasPrefix(strings.TrimSpace(line), "#") {
					kept = append(kept, line)
				}
			}
			clean := strings.TrimSpace(strings.Join(kept, "\n"))
			if clean != "" {
				_ = os.WriteFile(targetPath, []byte(clean+"\n"), 0o644)
			}
		}
		return true, 0

	default:
		return false, 0
	}
}
