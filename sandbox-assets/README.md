# Sandbox assets

Files uploaded into the throwaway sandbox that opens a Bill (see `src/sandbox/`).

- `extract.py`: reads the PDF and prints its text. Ours, MIT.
- `pypdf-*.whl`: pypdf, BSD-3-Clause. Pure Python, imported straight from the wheel.
- `typing_extensions-*.whl`: typing_extensions, PSF-2.0. Needed by pypdf on older Pythons.

The wheels are vendored so the sandbox never needs network access to install anything.
