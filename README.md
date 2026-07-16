# Ponytail Test

This project is a test bed for evaluating [Ponytail](https://github.com/DietrichGebert/ponytail) with Codex and Claude.

The same prompt will be tested in separate branches with and without Ponytail enabled. The resulting implementations can then be compared to review how Ponytail affects the code, including its size, complexity, structure, and overall approach.

## Test workflow

1. Create separate branches for each Codex and Claude test run.
2. Run the same prompt once with Ponytail enabled and once without it.
3. Keep all other inputs and conditions as consistent as possible.
4. Review the branch diffs to compare the generated code and implementation choices.

The goal is to make the effect of Ponytail visible through a straightforward, repeatable code comparison.
