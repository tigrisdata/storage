import * as readline from 'node:readline';

/**
 * Guard for interactive-only operations.
 * Fails fast with a helpful hint when stdin is not a TTY
 * (e.g., when called from a script or AI agent).
 */
export function requireInteractive(hint: string): void {
  if (process.stdin.isTTY) return;
  console.error(
    'Error: this command requires interactive input (not available in piped/scripted mode)'
  );
  console.error(`Hint: ${hint}`);
  process.exit(1);
}

/**
 * Prompt the user for y/N confirmation via readline.
 * Returns true only if the user types "y" (case-insensitive).
 */
export async function confirm(message: string): Promise<boolean> {
  // The question goes to stderr so stdout carries only the command's result,
  // which keeps --json output parseable when a prompt is shown.
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
  });

  return new Promise((resolve) => {
    rl.question(`${message} (y/N): `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y');
    });
  });
}
