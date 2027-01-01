"""Run a practical lab check in its own pytest process."""
import sys

import pytest


class _CheckEvidence:
    passed = False

    def pytest_runtest_logreport(self, report: pytest.TestReport) -> None:
        if report.when == "call" and report.passed and not hasattr(report, "wasxfail"):
            self.passed = True


if __name__ == "__main__":
    evidence = _CheckEvidence()
    result = pytest.main(plugins=[evidence])
    # Pytest can exit successfully when every check was skipped or marked xfail.
    if result in (pytest.ExitCode.OK, pytest.ExitCode.NO_TESTS_COLLECTED) and not evidence.passed:
        print("Lab ungraded: no practical check produced a passing result. Contact your instructor.", file=sys.stderr)
        result = pytest.ExitCode.NO_TESTS_COLLECTED
    sys.exit(result)
