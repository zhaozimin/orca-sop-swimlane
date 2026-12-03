#!/usr/bin/env python3
"""
[INPUT]: 依赖同目录 sop_bridge.py 的命令行；依赖 desk.py 的 DESK_ROOT / DESK_VAULT / DESK_VIDEO_ROOT 环境变量把项目根与笔记库指到临时目录；
         内容流程用 内容调度 的 desk.py intake 真立项（ORCA_CLI_COMMAND=false，不发消息）
         内容流程的步数从 内容调度 的 flow_steps.py 的 STEPS 现取，流程改了测试不用跟着改
[OUTPUT]: unittest 用例：chart 三个流程都能出图且泳道互不串；projects 能读出假项目的 ready 与交付证据
[POS]: bridge 的回归测试。只在临时目录造项目，不碰真实视频目录。运行：python3 -B bridge/test_bridge.py
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import json
import os
import runpy
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
BRIDGE = os.path.join(HERE, "sop_bridge.py")


def run(cmd, flow, env=None):
    out = subprocess.run([sys.executable, "-B", BRIDGE, cmd, flow], capture_output=True, text=True,
                         env={**os.environ, **(env or {})}, check=True)
    return json.loads(out.stdout)


with open(os.path.join(HERE, "flows.json"), encoding="utf-8") as _f:
    CONTENT_DIR = os.path.expanduser(json.load(_f)["内容"]["scripts"])  # 内容流程的真源目录，从 flows.json 取
CONTENT_DESK = os.path.join(CONTENT_DIR, "desk.py")
CONTENT_STEPS = os.path.join(CONTENT_DIR, "flow_steps.py")


def content(name="测试一期"):
    """用内容流程自己的 desk.py intake 在临时目录立一期；返回 (DESK_ROOT, DESK_VAULT) 环境"""
    root, vault = tempfile.mkdtemp(), tempfile.mkdtemp()
    tpl = os.path.join(vault, "90-system", "Template", "MOC 模板.md")
    os.makedirs(os.path.dirname(tpl))
    os.makedirs(os.path.join(vault, "01-projects"))
    with open(tpl, "w", encoding="utf-8") as f:
        f.write("---\ndescription:\ncreated:\nupdated:\nUID:\ntype:\nstatus:\n---\n")
    env = {**os.environ, "DESK_ROOT": root, "DESK_VAULT": vault, "ORCA_CLI_COMMAND": "false"}
    subprocess.run([sys.executable, "-B", CONTENT_DESK, "intake", "--name", name, "--note", f"这期做：{name}"],
                   capture_output=True, text=True, env=env, check=True)
    return {"DESK_ROOT": root, "DESK_VAULT": vault}


def course(root, name="2-测试课", done=(), files=()):
    """在 root/课程/系列/课 下造一节课：进度.json 记 done 的步骤，files 是要放好的文件"""
    lesson = os.path.join(root, "个人知识管理", "9. 测试系列", name)
    os.makedirs(os.path.join(lesson, "资料文件"))
    notes = tempfile.mkdtemp()
    st = {"name": name, "notes": notes, "script": os.path.join(notes, name + ".md"), "made": {}, "moved": [],
          "steps": {i: {"state": "done", "at": "2026-11-30T00:00:00"} for i in done}}
    with open(os.path.join(lesson, "资料文件", "进度.json"), "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False)
    for rel in files:
        path = os.path.join(lesson, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write("x")
    return lesson


class Chart(unittest.TestCase):
    def test_all_flows_draw(self):
        for flow in ("课程", "商单", "内容"):
            d = run("chart", flow)
            self.assertIn('class="flow"', d["svg"])
            self.assertEqual(d["boss"], "制片")
            self.assertTrue(d["me"])
            ids = {s["id"] for s in d["steps"]}
            for s in d["steps"]:
                self.assertTrue(set(s["needs"]) <= ids, s["id"])
                self.assertIn(f'data-id="{s["id"]}"', d["svg"])  # 每一步都画在图上，面板靠它着色

    def test_content_flow(self):
        d = run("chart", "内容")
        self.assertEqual(len(d["steps"]), len(runpy.run_path(CONTENT_STEPS)["STEPS"]))  # 步数随真源，不写死
        self.assertIn("编导", d["lanes"])
        self.assertNotIn("编导", run("chart", "课程")["lanes"])  # 课程与内容共用 kit/flowchart.py，靠 FLOW_DIR 分开


class Projects(unittest.TestCase):
    def test_ready_and_evidence(self):
        root = tempfile.mkdtemp()
        done = ["N0", "N1", "N2", "G1", "N3", "N4", "G2", "N5", "N6"]
        course(root, done=done, files=["音频/原声音频.wav"])
        ps = run("projects", "课程", {"DESK_ROOT": root})
        self.assertEqual(len(ps), 1)
        p = ps[0]
        self.assertEqual(p["name"], "2-测试课")
        self.assertEqual(p["group"], "个人知识管理/9. 测试系列")
        self.assertIn("N7", p["ready"])        # 导出原声：录完了之后轮到它
        self.assertIn("N11", p["ready"])       # 改片头高亮：定大纲之后就能做
        self.assertNotIn("N10", p["ready"])    # 视频初稿还要等审粗剪
        rows = p["evidence"]["N7"]
        self.assertTrue(rows and rows[0]["ok"], rows)

    def test_missing_file_is_reported(self):
        root = tempfile.mkdtemp()
        course(root, done=["N0", "N1", "N2", "G1", "N3", "N4", "G2", "N5", "N6"])
        p = run("projects", "课程", {"DESK_ROOT": root})[0]
        self.assertFalse(p["evidence"]["N7"][0]["ok"])
        self.assertIn("缺文件", p["evidence"]["N7"][0]["why"])

    def test_content_project(self):
        ps = run("projects", "内容", content())
        self.assertEqual([p["name"] for p in ps], ["测试一期"])
        self.assertEqual(ps[0]["steps"]["N0"]["state"], "done")
        self.assertIn("N1", ps[0]["ready"])

    def test_empty_root(self):
        self.assertEqual(run("projects", "课程", {"DESK_ROOT": tempfile.mkdtemp()}), [])
        self.assertEqual(run("projects", "商单", {"DESK_VIDEO_ROOT": tempfile.mkdtemp()}), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
