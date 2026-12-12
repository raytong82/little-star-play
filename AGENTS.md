---
description: Always verify, commit, and push completed repository changes to GitHub at the end of every task.
---

# GitHub Commit & Push Rule

At the end of every coding or content task in this repository:

1. **Verify First**: Ensure required builds (`npm run build`), unit checks, and UI/browser verifications pass for your latest edits before committing.
2. **Keep the Diff Clean**: Check `git status --short`. Restore incidental build caches (for example `git checkout -- tsconfig.tsbuildinfo` when only modified by type-checking) and never commit temporary scratch scripts, build artifacts, or secrets.
3. **Always Commit & Push**: Stage all intended files, create a clear commit message, and push to `origin main` (or the active working branch if you are working on a feature branch) automatically — **do not** leave verified changes unpushed waiting for separate confirmation unless the user explicitly asks not to push.
4. **Report Clearly**: Verify `git status --short` is clean after pushing, and include the commit hash and pushed branch in your final summary. If `git push` fails (e.g., remote rejection or disconnected GitHub), leave the commit ready locally and report the exact error.
