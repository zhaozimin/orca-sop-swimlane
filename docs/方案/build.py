#!/usr/bin/env python3
"""
[INPUT]: 依赖 ~/.agents/skills/课程调度 与 商单调度 的 flow_steps.py（STEPS、LANES）；
         依赖 ~/path/to/deliverables 下两份 Bot 团队方案 HTML 里 flowchart.py 画好的泳道图 SVG 与样式
[OUTPUT]: 生成同目录 方案.html（由 方案.tpl.html 注入真实泳道图、样式、步骤数据）
[POS]: docs/方案 的组装器。方案页的泳道图直接取自原 SOP 页面，保证 1:1；本脚本不画图、不改步骤
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import importlib.util
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
HOME = os.path.expanduser("~")
SKILLS = os.path.join(HOME, ".agents/skills")
DELIV = os.path.join(HOME, "path/to/deliverables")

# ---- 两套流程的来源 ----
FLOWS = {
    "课程": (os.path.join(SKILLS, "课程调度/scripts/flow_steps.py"), os.path.join(DELIV, "课程/课程Bot团队方案.html")),
    "商单": (os.path.join(SKILLS, "商单调度/scripts/flow_steps.py"), os.path.join(DELIV, "商单Bot团队方案.html")),
}


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def flow_svg(page, lanes):
    """取泳道主图：class="flow"（不是 hub 总图）的 div，到它的 </svg></div> 为止"""
    i = re.search(r'<div class="flow"[^>]*>', page).start()
    j = page.index("</svg></div>", i) + len("</svg></div>")
    div = page[i:j]
    div = re.sub(r'^<div class="flow"[^>]*>', '<div class="flow live">', div)
    cols = f"44fr repeat({len(lanes)},168fr)"
    div = re.sub(r'<div class="heads"[^>]*>', f'<div class="heads" style="grid-template-columns:{cols}">', div, count=1)
    return div


def flow_css(page):
    """原页面样式里「流程图」段落与配色变量，原样搬来"""
    css = re.search(r"<style[^>]*>(.*?)</style>", page, re.S).group(1)
    root = css[: css.index("*{box-sizing")]
    flow = css[css.index("/* ---- 流程图 ---- */"): css.index(".panel{")]
    return root + "\n" + flow


def main():
    data, svgs, css = {}, {}, ""
    for flow, (steps_py, page_path) in FLOWS.items():
        mod = load(steps_py, "fs_" + ("kc" if flow == "课程" else "sd"))
        page = open(page_path, encoding="utf-8").read()
        css = css or flow_css(page)
        svgs[flow] = flow_svg(page, mod.LANES)
        data[flow] = {
            "lanes": mod.LANES,
            "steps": [{k: s.get(k, False) for k in ("id", "lane", "no", "title", "kind", "how", "needs", "files", "say", "alt", "manual", "deliver")} for s in mod.STEPS],
        }
    tpl = open(os.path.join(HERE, "方案.tpl.html"), encoding="utf-8").read()
    out = (tpl.replace("/*FLOWCSS*/", css)
              .replace("<!--FLOW_课程-->", svgs["课程"])
              .replace("<!--FLOW_商单-->", svgs["商单"])
              .replace("/*STEPS*/null", json.dumps(data, ensure_ascii=False).replace("</", "<\\/")))
    with open(os.path.join(HERE, "方案.html"), "w", encoding="utf-8") as f:
        f.write(out)
    print("写好：", os.path.join(HERE, "方案.html"), len(out), "字节")


if __name__ == "__main__":
    main()
