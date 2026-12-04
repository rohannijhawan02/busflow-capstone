"""Build and verify all report PNGs. Run python report/figure_tools/generate.py."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory

from drawing import export
from eta_flow import eta_algorithm
from interaction import occupancy_activity, occupancy_sequence, passenger_activity, tracking_sequence
from lifecycle import deployment, procedural, states
from structure import architecture, classes, gantt, use_cases
from wireframes import wireframes

FIGURES = {
    1: ("fig_01_gantt_wbs.png", gantt),
    2: ("fig_02_system_architecture.png", architecture),
    3: ("fig_03_use_case_diagram.png", use_cases),
    4: ("fig_04_class_diagram.png", classes),
    5: ("fig_05_seq_tracking_eta.png", tracking_sequence),
    6: ("fig_06_seq_occupancy_edge.png", occupancy_sequence),
    7: ("fig_07_act_passenger_journey.png", passenger_activity),
    8: ("fig_08_act_occupancy_processing.png", occupancy_activity),
    9: ("fig_09_state_trip_and_gate.png", states),
    10: ("fig_10_ui_wireframes_all.png", wireframes),
    11: ("fig_11_procedural_workflow.png", procedural),
    12: ("fig_12_deployment_diagram.png", deployment),
    14: ("fig_14_eta_map_matching_flow.png", eta_algorithm),
}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("numbers", metavar="FIGURE", type=int, nargs="*",
                        help="Optional figure numbers. The default builds all figures.")
    args = parser.parse_args()
    numbers = args.numbers or FIGURES
    invalid = set(numbers).difference(FIGURES)
    if invalid:
        parser.error(f"Unknown figure numbers: {sorted(invalid)}")
    output = Path(__file__).resolve().parents[2] / "report" / "figures"
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="capstone-render-") as directory:
        temp = Path(directory)
        for number in numbers:
            filename, build = FIGURES[number]
            export(build(), output / filename, temp)


if __name__ == "__main__":
    main()
