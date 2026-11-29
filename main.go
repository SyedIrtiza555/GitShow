package main

import (
	"embed"
	"os"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"

	"gitgraph/internal/rebase"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	if handled, code := rebase.MaybeHandleEditorInvocation(os.Args); handled {
		os.Exit(code)
	}

	var cliArgs []string
	if len(os.Args) > 1 {
		cliArgs = os.Args[1:]
	}

	app := NewApp(cliArgs)

	err := wails.Run(&options.App{
		Title:     "GitGraph v4",
		Width:     1440,
		Height:    900,
		MinWidth:  900,
		MinHeight: 600,
		Frameless: true,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 238, G: 241, B: 246, A: 1},
		OnStartup:        app.startup,
		OnShutdown:       app.shutdown,
		Windows: &windows.Options{
			WebviewIsTransparent: false,
			WindowIsTranslucent:  false,
			DisableFramelessWindowDecorations: false,
			Theme:                windows.SystemDefault,
		},
		Bind: []interface{}{
			app,
		},
	})

	if err != nil {
		println("Error:", err.Error())
	}
}
