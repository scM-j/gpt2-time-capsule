"""Run an upstream, checksum-verified pip wheel in embedded Python."""
import runpy
import sys

sys.path.insert(0, sys.argv.pop(1))
runpy.run_module("pip", run_name="__main__")
