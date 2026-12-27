package main

import (
	"fmt"
	"os"
	"os/exec"
)

func showError(message string) {
	fmt.Fprintln(os.Stderr, message)
	_ = exec.Command("notify-send", "Literactiva Studio", message).Run()
}
