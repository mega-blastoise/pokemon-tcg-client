# Plain Voice Check

A copy of the `plain-voice` writing skill's scanner. The Docs workflow runs it on the docsite and the package READMEs, and fails the check on any flag.

```sh
python3 scripts/plain-voice/scan.py docsites/guide/content README.md packages/*/README.md
```

Add `--fix-titles` to rewrite headings in Title Case. End a line with `<!-- voice-ok -->` to accept a deliberate exception.

The skill (`~/.claude/skills/plain-voice/`) is the source of truth. When it changes, copy `scan.py` and `banned-words.txt` here again.
