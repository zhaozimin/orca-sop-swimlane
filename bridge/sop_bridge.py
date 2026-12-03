#!/usr/bin/env python3
"""
[INPUT]: 依赖 flows.json 指向的 {课程,商单,内容}调度/scripts 里的 flow_steps.py（STEPS、LANES、FLOW）与 desk.py（Project、projects、evidence）；
         依赖各流程自己的画图脚本（kit/flowchart.py 的 chart() 或 deliverables/flowchart.py 的 svg()）
[OUTPUT]: 命令行 `sop_bridge.py chart <流程>` 与 `sop_bridge.py projects <流程>`，向 stdout 打印一行 JSON
[POS]: 插件与调度系统之间唯一的桥。只读：不写 进度.json、不派活。插件 worker 每次轮询启动它一次。
       一个进程只载入一个流程：各流程的模块同名（flow_steps、desk），混载会串；
       FLOW_DIR 设为本流程 scripts，共用的 kit/flowchart.py 据此读对 flow_steps
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import contextlib
import importlib.util
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
STEP_KEYS = ("id", "lane", "no", "title", "kind", "how", "needs", "say", "alt", "manual", "deliver", "quote", "check")


# ============================================================
#  载入
# ============================================================
def config(flow):
    with open(os.path.join(HERE, "flows.json"), encoding="utf-8") as f:
        flows = json.load(f)
    if flow not in flows:
        raise SystemExit(f"没有这个流程：{flow}。现有：{'、'.join(flows)}")
    return {k: os.path.expanduser(v) for k, v in flows[flow].items()}


def load_scripts(cfg):
    """把调度脚本目录放到最前，再 import；画图脚本按路径载入"""
    sys.path.insert(0, cfg["scripts"])
    os.environ["FLOW_DIR"] = cfg["scripts"]
    import flow_steps  # noqa: E402
    return flow_steps


def load_by_path(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    with contextlib.redirect_stdout(io.StringIO()):  # 画图脚本载入时不许污染 stdout
        spec.loader.exec_module(mod)
    return mod


def roles(fs, cfg):
    """主人、调度 Bot、甲方。新引擎（课程、内容）写在 FLOW 里；商单还是旧引擎，没有 FLOW，用 flows.json 的值"""
    flow = getattr(fs, "FLOW", {})
    return {"me": flow.get("me", cfg.get("me")), "boss": flow.get("dispatcher", cfg.get("boss")),
            "client": flow.get("client", cfg.get("client"))}


def file_spec(f):
    """files 条目：字符串 = 路径；[路径, 规则] = 带规则（数量、same、定稿、正则）"""
    return {"path": f, "rule": None} if isinstance(f, str) else {"path": f[0], "rule": f[1]}


# ============================================================
#  chart：流程定义 + 原样的泳道图
# ============================================================
def chart(flow):
    cfg = config(flow)
    fs = load_scripts(cfg)
    drawer = load_by_path(cfg["chart"], "sop_chart")
    draw = getattr(drawer, "chart", None) or getattr(drawer, "svg")
    steps = []
    for s in fs.STEPS:
        row = {k: s.get(k) for k in STEP_KEYS}
        row["files"] = [file_spec(f) for f in s.get("files", [])]
        steps.append(row)
    sources = [os.path.join(cfg["scripts"], "flow_steps.py"), cfg["chart"]]
    return {
        "flow": flow,
        "lanes": fs.LANES,
        **roles(fs, cfg),
        "steps": steps,
        "svg": draw(),
        "sig": [os.stat(p).st_mtime_ns for p in sources],
    }


# ============================================================
#  projects：每个进行中项目的状态与交付证据
# ============================================================
def projects(flow):
    cfg = config(flow)
    fs = load_scripts(cfg)
    desk = load_by_path(os.path.join(cfg["scripts"], "desk.py"), "sop_desk")
    me = roles(fs, cfg)["me"]
    out = []
    for p in desk.projects():
        ready = p.ready()
        evid = {}
        for s in ready:
            if s["kind"] == "bot" or desk.LANES[s["lane"]] != me:
                continue
            rows = []
            for f in s.get("files", []):
                spec = file_spec(f)
                miss = desk.evidence(p, {**s, "files": [f]})
                rows.append({"path": p.fill(spec["path"]), "ok": not miss, "why": "；".join(miss)})
            evid[s["id"]] = rows
        group = os.path.relpath(os.path.dirname(p.dir), desk.VIDEO)
        out.append({
            "flow": flow,
            "name": p.name,
            "dir": p.dir,
            "group": "" if group == "." else group,
            "script": p.st.get("script", ""),
            "steps": p.st.get("steps", {}),
            "ready": [s["id"] for s in ready],
            "evidence": evid,
            "updated": os.stat(p.path).st_mtime_ns // 1_000_000,
        })
    return out


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("chart", "projects"):
        raise SystemExit("用法：sop_bridge.py chart|projects <流程>")
    cmd, flow = sys.argv[1], sys.argv[2]
    data = chart(flow) if cmd == "chart" else projects(flow)
    sys.stdout.write(json.dumps(data, ensure_ascii=False))


if __name__ == "__main__":
    main()
