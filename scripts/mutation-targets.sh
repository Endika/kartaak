#!/usr/bin/env bash
# Comma-separated logic files a PR must leave without surviving mutants: every changed
# source file plus the source file behind every changed test. The entry point and
# bootstrap, the views that build DOM, the audio player, interfaces, the in-memory
# repository and the translation tables stay out.
set -euo pipefail
base="$1"
# A deleted test counts too: removing it can leave its source with surviving mutants.
# A moved test does not: relocating it changes nothing about what it kills.
git diff --name-only --find-renames --diff-filter=AMD "$base"...HEAD -- src tests |
  while read -r f; do
    case "$f" in
      tests/*.test.ts)
        src="src/${f#tests/}"
        src="${src%.test.ts}.ts"
        [ -f "$src" ] && echo "$src"
        ;;
      *) [ -f "$f" ] && echo "$f" ;;
    esac
  done |
  grep -E '^src/.*\.ts$' |
  grep -vE '\.d\.ts$|^src/main\.ts$|^src/bootstrap/|^src/presentation/AppRouter\.ts$|^src/presentation/components/(CardFlip|EditCardModal|Layout|MarkIssueModal|Modal|ResolveIssueModal|StudyStats|toggleGroup)\.ts$|^src/presentation/pages/([A-Za-z]+Page|add-more-cards/(formView|previewView)|study-detail/view)\.ts$|/I[A-Z][A-Za-z]+\.ts$|/InMemory[A-Za-z]+\.ts$|^src/infrastructure/audio/SoundPlayer\.ts$|^src/shared/i18n/messages/' |
  sort -u | paste -sd, -
