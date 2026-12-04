"""Add native PowerPoint transitions and grouped entrance fades without repacking media."""
import argparse
import re
from collections import defaultdict
from copy import deepcopy
from itertools import count
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile

from lxml import etree as ET

P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"


def child(parent, tag, **attrs):
    return ET.SubElement(parent, P + tag, attrs)


# Object IDs here refer to the reviewed static submission only.
SUBMISSION_BUILDS = {
    8: ((6, 7, 8, 9, 10, 11, 26), (24, 12, 13, 14, 15, 16, 17, 27),
        (25, 18, 19, 20, 21, 22, 23, 28, 29)),
    10: ((6, 7, 8, 9, 10), (11, 12, 13, 14, 15), (16, 17, 18, 19, 20)),
    11: ((6, 7), (8, 9), (10, 11)),
    12: ((6, 7), (8, 9), (10, 11, 13, 14)),
    13: ((6, 7), (8, 9), (10, 11)),
    14: ((6, 7, 8), (9,), (10, 11, 12, 13), (14, 15)),
}


def apply(slide, number, submission):
    groups = defaultdict(list)
    for shape in slide.findall(P + "cSld/" + P + "spTree/*"):
        props = shape.find("*/" + P + "cNvPr")
        if props is None:
            continue
        spid = props.get("id")
        if submission and number in SUBMISSION_BUILDS:
            group = next((g for g, members in enumerate(SUBMISSION_BUILDS[number], 1)
                          if int(spid) in members), None)
        else:
            match = re.match(r"Motion ([1-4])\s", props.get("name", ""))
            group = int(match[1]) if match else None
        if group:
            groups[group].append((spid, shape.tag == P + "sp"))

    timing = slide.find(P + "timing")
    if slide.find(P + "transition") is None:
        transition = ET.Element(P + "transition", spd="fast")
        if number in (6, 11):
            child(transition, "push", dir="l")
        else:
            child(transition, "fade")
        insert_ordered(slide, transition, {"timing", "extLst"})

    if not groups:
        return 0
    if timing is None:
        timing = ET.Element(P + "timing")
        insert_ordered(slide, timing, {"extLst"})
    ids = count(max([int(n.get("id")) for n in timing.iter(P + "cTn")] or [0]) + 1)

    def node(parent, **attrs):
        return child(parent, "cTn", id=str(next(ids)), **attrs)

    def parallel(parent, delay, **attrs):
        item = node(child(parent, "par"), fill="hold", **attrs)
        child(child(item, "stCondLst"), "cond", delay=delay)
        return item

    mains = [n for n in timing.iter(P + "cTn") if n.get("nodeType") == "mainSeq"]
    if mains:
        main = mains[0]
    else:
        roots = [n for n in timing.iter(P + "cTn") if n.get("nodeType") == "tmRoot"]
        if roots:
            root = roots[0]
        else:
            times = timing.find(P + "tnLst")
            if times is None:
                times = ET.Element(P + "tnLst")
                timing.insert(0, times)
            root = node(child(times, "par"), dur="indefinite", restart="never", nodeType="tmRoot")
        seq = child(ensure(root, "childTnLst"), "seq", concurrent="1", nextAc="seek")
        main = node(seq, dur="indefinite", nodeType="mainSeq")
        for tag, event in (("prevCondLst", "onPrev"), ("nextCondLst", "onNext")):
            condition = child(child(seq, tag), "cond", evt=event, delay="0")
            child(child(condition, "tgtEl"), "sldTgt")

    sequence = ensure(main, "childTnLst")
    auto = len(sequence) == 0
    existing = {n.get("spid") for n in timing.iter(P + "spTgt")}
    added = 0
    for _, shapes in sorted(groups.items()):
        shapes = [(spid, is_text) for spid, is_text in shapes if spid not in existing]
        if not shapes:
            continue
        batch = parallel(sequence, "indefinite")
        if auto:
            begin = child(batch.find(P + "stCondLst"), "cond", evt="onBegin", delay="0")
            child(begin, "tn", val=main.get("id"))
        simultaneous = parallel(child(batch, "childTnLst"), "0")
        effects = child(simultaneous, "childTnLst")
        for idx, (spid, is_text) in enumerate(shapes):
            trigger = "withEffect" if auto or idx else "clickEffect"
            effect = parallel(effects, "0", presetID="10", presetClass="entr",
                              presetSubtype="0", grpId="0", nodeType=trigger)
            actions = child(effect, "childTnLst")
            setter = child(actions, "set")
            behavior = child(setter, "cBhvr")
            instant = node(behavior, dur="1", fill="hold")
            child(child(instant, "stCondLst"), "cond", delay="0")
            child(child(behavior, "tgtEl"), "spTgt", spid=spid)
            child(child(behavior, "attrNameLst"), "attrName").text = "style.visibility"
            child(child(setter, "to"), "strVal", val="visible")
            fade = child(actions, "animEffect", transition="in", filter="fade")
            behavior = child(fade, "cBhvr")
            node(behavior, dur="350")
            child(child(behavior, "tgtEl"), "spTgt", spid=spid)
            if is_text:
                child(ensure(timing, "bldLst"), "bldP", spid=spid, grpId="0", animBg="1")
            added += 1
        auto = False
    return added


def ensure(parent, tag):
    item = parent.find(P + tag)
    return child(parent, tag) if item is None else item


def insert_ordered(parent, item, following):
    index = next((i for i, el in enumerate(parent) if ET.QName(el).localname in following), len(parent))
    parent.insert(index, item)


def run(source, output):
    if source.resolve() == output.resolve():
        raise ValueError("Choose a distinct output path.")
    with NamedTemporaryFile(dir=output.parent, delete=False, suffix=".pptx") as temp:
        staging = Path(temp.name)
    try:
        with ZipFile(source) as original, ZipFile(staging, "w") as final:
            for entry in original.infolist():
                data = original.read(entry)
                if match := re.fullmatch(r"ppt/slides/slide(\d+)\.xml", entry.filename):
                    slide = ET.fromstring(data)
                    total = apply(slide, int(match[1]), source.name == "CPG_2026-50_BusFlow_Submission_Static.pptx")
                    data = ET.tostring(slide, encoding="UTF-8", xml_declaration=True, standalone=True)
                    print(f"Slide {match[1]}: {total} new entrances")
                final.writestr(deepcopy(entry), data)
        staging.replace(output)
    finally:
        staging.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    run(args.input, args.output)
