# Prioritizer

Put a list in priority order by answering one question at a time: of these two
items, which matters more?

**<https://prioritizer.tomvanantwerp.com>**

Type or paste your items, one per line, choose a goal, and pick the winner of
each pair until you get your result. You can undo an answer, including the last
one, or go back and edit the list. Editing the list starts the questions over.
If you have already answered some, editing or clearing the list asks first.

## Goals

- **Just the top one**
- **Top 3**
- **Top 5**
- **Everything**, ranked from first to last

## How ranking works

Asking for less usually means fewer questions.

- **Everything** uses Ford–Johnson merge insertion, a sorting method designed to
  need very few comparisons.
- **A top goal** runs a knockout tournament. The winner comes first, and each
  following place is decided among the items that lost directly to those already
  placed. If the goal covers all the items, or all but one, it does a full sort
  instead.

For a list of 20 items:

| Goal             | Questions                        |
| :--------------- | :------------------------------- |
| Everything       | About 61 on average, at most 62  |
| Top 5            | About 32 on average              |
| Top 3            | About 26 on average              |
| Just the top one | 19                               |

## Your data

Your list and answers are saved in your browser's local storage, so a refresh
does not lose them. They are never sent anywhere.

## Development

Requires Node 24 and pnpm.

```sh
pnpm install
pnpm dev        # local development server
pnpm test       # run the tests
pnpm typecheck  # check types
pnpm build      # build to dist/
pnpm preview    # serve the build
```

## Deployment

Netlify deploys `master` and builds a preview for each pull request, using the
settings in `netlify.toml`.
