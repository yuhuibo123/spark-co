#!/usr/bin/env python3
"""
把 MediaCrawler 爬取的小红书 JSON 数据导入 Supabase collected_items 表。
在服务器上运行：
  python3 import-crawl-to-supabase.py \
    --supabase-url https://xxx.supabase.co \
    --supabase-key YOUR_SERVICE_ROLE_KEY \
    --crawl-dir /path/to/MediaCrawler/data/xhs/json
"""
import argparse
import json
import os
import ssl
import sys
import urllib.request
import urllib.error
from datetime import datetime, timezone
from pathlib import Path


DEFAULT_USER_ID = "default_user"


# ── 字段映射（MediaCrawler XHS → collected_items）──────────────

def parse_count(value):
    if value is None:
        return None
    if isinstance(value, int):
        return value
    s = str(value).strip().replace(",", "")
    if not s:
        return None
    try:
        base = float("".join(c for c in s if c.isdigit() or c == "."))
        if "万" in s or "w" in s.lower():
            return int(base * 10000)
        if "k" in s.lower():
            return int(base * 1000)
        return int(base)
    except Exception:
        return None


def parse_time(value):
    if not value:
        return None
    if isinstance(value, (int, float)):
        try:
            return datetime.fromtimestamp(value / 1000 if value > 1e10 else value,
                                          tz=timezone.utc).isoformat()
        except Exception:
            return None
    return str(value)


def first_str(*values):
    for v in values:
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ""


def map_item(raw: dict, keyword: str = "") -> dict:
    title = first_str(raw.get("title"), raw.get("note_title"),
                      raw.get("desc"), raw.get("content"), "未命名素材")
    raw_content = first_str(raw.get("desc"), raw.get("content"),
                             raw.get("text"), raw.get("title"))
    likes      = parse_count(raw.get("liked_count") or raw.get("likes_count"))
    favorites  = parse_count(raw.get("collected_count") or raw.get("favorites_count"))
    shares     = parse_count(raw.get("share_count") or raw.get("shares_count"))
    comments   = parse_count(raw.get("comment_count") or raw.get("comments_count"))
    total      = (likes or 0) + (favorites or 0) + (shares or 0) + (comments or 0)
    heat_score = min(100, round(__import__("math").log10(total + 1) * 20)) if total > 0 else 0

    # 评论样本
    comment_list = raw.get("comments") or []
    comment_samples = []
    if isinstance(comment_list, list):
        for c in comment_list[:5]:
            text = ""
            if isinstance(c, dict):
                text = first_str(c.get("content"), c.get("text"), c.get("comment"))
            elif isinstance(c, str):
                text = c
            if text:
                comment_samples.append(text)

    return {
        "user_id":              DEFAULT_USER_ID,
        "platform":             "xhs",
        "platform_item_id":     first_str(raw.get("note_id"), raw.get("id")),
        "platform_author_id":   first_str(raw.get("user_id"), raw.get("author_id")),
        "title":                title,
        "author_name":          first_str(raw.get("nickname"), raw.get("author_name"), "未知作者"),
        "author_profile_url":   first_str(raw.get("author_profile_url")) or None,
        "content_url":          first_str(raw.get("note_url"), raw.get("url")) or None,
        "published_at":         parse_time(raw.get("time") or raw.get("publish_time")),
        "raw_content":          raw_content,
        "summary":              raw_content[:220] or title,
        "thumbnail_url":        (raw.get("image_list") or [None])[0]
                                if isinstance(raw.get("image_list"), list) else None,
        "likes_count":          likes,
        "favorites_count":      favorites,
        "shares_count":         shares,
        "comments_count":       comments,
        "comment_samples":      comment_samples,
        "fan_language_samples": [],
        "heat_score":           heat_score,
        "interaction_strength": (
            f"点赞 {likes or 0}，收藏 {favorites or 0}，"
            f"评论 {comments or 0}，转发 {shares or 0}。"
        ),
        "repeatability":        "待 AI 拆解。",
        "hot_reason":           f"来自关键词「{keyword}」的真实采集结果。" if keyword else "真实采集结果。",
        "fit_reason":           "待结合创作者档案判断。",
        "user_note":            "MediaCrawler 真实采集，待 AI 拆解。",
        "saved_to_library":     False,
        "used_for_creation":    False,
        "raw_payload":          raw,
    }


# ── Supabase 写入 ──────────────────────────────────────────────

def supabase_insert(url: str, key: str, rows: list) -> dict:
    endpoint = f"{url.rstrip('/')}/rest/v1/collected_items"
    payload = json.dumps(rows).encode()
    req = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "apikey":        key,
            "Authorization": f"Bearer {key}",
            "Content-Type":  "application/json",
            "Prefer":        "return=minimal,resolution=ignore-duplicates",
        },
    )
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    try:
        with urllib.request.urlopen(req, context=ctx) as resp:
            return {"ok": True, "status": resp.status}
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        return {"ok": False, "status": e.code, "error": body}


# ── 主流程 ─────────────────────────────────────────────────────

def find_json_files(crawl_dir: str) -> list:
    base = Path(crawl_dir)
    files = []
    for pattern in ["**/*contents*.json", "**/*search*.json", "**/*.json"]:
        for f in base.glob(pattern):
            if f.is_file() and f.stat().st_size > 10:
                files.append(f)
    # 去重并按修改时间倒序
    seen = set()
    unique = []
    for f in sorted(files, key=lambda x: x.stat().st_mtime, reverse=True):
        if f not in seen:
            seen.add(f)
            unique.append(f)
    return unique


def main():
    parser = argparse.ArgumentParser(description="导入 MediaCrawler XHS 数据到 Supabase")
    parser.add_argument("--supabase-url", required=True)
    parser.add_argument("--supabase-key", required=True)
    parser.add_argument("--crawl-dir",    required=True,
                        help="MediaCrawler 输出目录，如 /root/MediaCrawler/data/xhs/json")
    parser.add_argument("--batch-size",   type=int, default=50)
    parser.add_argument("--dry-run",      action="store_true",
                        help="只打印，不写入 Supabase")
    args = parser.parse_args()

    files = find_json_files(args.crawl_dir)
    if not files:
        print(f"[!] 在 {args.crawl_dir} 下没找到 JSON 文件")
        sys.exit(1)

    print(f"[✓] 找到 {len(files)} 个 JSON 文件")

    all_rows = []
    for f in files:
        try:
            with open(f, encoding="utf-8") as fp:
                data = json.load(fp)
            items = data if isinstance(data, list) else data.get("data", [data])
            keyword = f.stem.replace("_contents", "").replace("search_", "")
            for raw in items:
                if isinstance(raw, dict):
                    all_rows.append(map_item(raw, keyword))
        except Exception as e:
            print(f"[!] 跳过 {f.name}：{e}")

    # 去掉没有标题的
    all_rows = [r for r in all_rows if r["title"]]
    print(f"[✓] 共解析 {len(all_rows)} 条记录")

    if args.dry_run:
        print("[dry-run] 示例（前2条）：")
        for row in all_rows[:2]:
            print(json.dumps({k: v for k, v in row.items()
                               if k != "raw_payload"}, ensure_ascii=False, indent=2))
        return

    # 分批写入
    total_ok = 0
    for i in range(0, len(all_rows), args.batch_size):
        batch = all_rows[i : i + args.batch_size]
        result = supabase_insert(args.supabase_url, args.supabase_key, batch)
        if result["ok"]:
            total_ok += len(batch)
            print(f"[✓] 批次 {i//args.batch_size + 1}：写入 {len(batch)} 条")
        else:
            print(f"[✗] 批次 {i//args.batch_size + 1} 失败：{result.get('error', '')[:200]}")

    print(f"\n完成：共写入 {total_ok} / {len(all_rows)} 条到 Supabase collected_items")


if __name__ == "__main__":
    main()
