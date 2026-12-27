#!/usr/bin/env python3
"""Regenerate compact offline fixtures from Lichess CC0 data. Not needed for normal builds."""
import argparse
import csv
from collections import defaultdict
import hashlib
import heapq
import io
import json
from pathlib import Path
import re
import chess
import zstandard

ROOT = Path(__file__).resolve().parents[1] / "src" / "school" / "data"
ROOT.mkdir(exist_ok=True, parents=True)

def save(filename, rows):
    # One row per line keeps dataset changes reviewable.
    with (ROOT / filename).open("w",encoding="utf-8") as file:
        file.write("[\n" + ",\n".join(json.dumps(row,ensure_ascii=False,separators=(',',':')) for row in rows) + "\n]\n")
    print(filename, len(rows), "entries")

def openings(path):
    rows = []
    tree = defaultdict(dict)
    for filename in sorted(path.glob("[a-e].tsv")):
        with filename.open(encoding="utf-8") as file:
            for row in csv.DictReader(file,delimiter="\t"):
                pos=chess.Board()
                line = []
                for san in re.sub(r"\d+\.\s*", "",row["pgn"]).split():
                    m=pos.parse_san(san)
                    variants=tree[" ".join(pos.epd().split()[:4])]
                    edge=variants.setdefault(m.uci(), [0,len(rows)])
                    edge[0]+=1
                    if edge[1] < len(rows) and len(row["pgn"]) < len(rows[edge[1]][3]):
                        edge[1] = len(rows)
                    line.append(m.uci())
                    pos.push(m)
                rows.append([row["eco"],row["name"]," ".join(line),row["pgn"]])
    assert len(rows)>3500
    save("openings.json",rows)
    with (ROOT / 'branches.json').open('w',encoding='utf-8') as file:
        file.write('{\n'+',\n'.join(json.dumps(key)+':'+json.dumps([[m,*fields] for m,fields in sorted(variants.items(),key=lambda i:-i[1][0])],separators=(',',':')) for key,variants in tree.items())+'\n}\n')
    print(len(tree),'unique branching positions')

THEMES = (
    "smotheredMate doubleBishopMate hookMate arabianMate anastasiaMate dovetailMate bodenMate "
    "backRankMate kingsideAttack queensideAttack exposedKing castling enPassant promotion "
    "underPromotion clearance interference intermezzo xRayAttack defensiveMove quietMove "
    "attraction deflection trappedPiece discoveredAttack sacrifice doubleCheck skewer "
    "capturingDefender pin fork hangingPiece advancedPawn pawnEndgame knightEndgame "
    "bishopEndgame rookEndgame queenEndgame zugzwang mateIn4 mateIn3 mateIn2 mateIn1 "
    "equality advantage crushing"
).split()

def problems(path):
    # Curate by activity/consensus, and distribute across strengths instead of
    # taking a consecutive block dominated by a single rating band.
    pools = defaultdict(list)
    with path.open('rb') as file, zstandard.ZstdDecompressor().stream_reader(file) as raw:
        reader = csv.reader(io.TextIOWrapper(raw,encoding="utf-8"))
        next(reader)
        for i,row in enumerate(reader):
            pid, fen, moves, rating, rd, pop, count, tags = row[:8]
            if int(rd)>98 or int(pop)<85 or int(count)<100 or len(moves.split())>14: continue
            r = int(rating)
            if r < 400 or r > 2700: continue
            themes = set(tags.split())
            allowed = [t for t in THEMES if t in themes]
            if not allowed: continue
            # Maximum one primary motif. Other motifs stay searchable.
            main = allowed[0]
            bucket = sum(r>v for v in [850,1100,1350,1600,1850,2100,2350])
            group = pools[main, bucket]
            priority=(int(pop)*3 - int(rd) + min(37, int(count)//500), int(count), pid)
            val=(priority, [pid,fen,moves,r," ".join(allowed)])
            capacity = 260 if main in ('mateIn1','mateIn2','fork') else 100
            if len(group)<capacity:
                heapq.heappush(group,val)
            elif priority>group[0][0]:
                heapq.heapreplace(group,val)
    seen=set()
    all_rows=[]
    for motif in THEMES:
        groups=[sorted(pools[motif,index], reverse=True) for index in range(8)]
        amount=0
        limit = 540 if motif in ('mateIn1','mateIn2','fork') else 170
        for ri in range(max(map(len,groups))):
            for group in groups:
                if ri>=len(group) or amount>=limit: continue
                _, item=group[ri]
                board=chess.Board(item[1])
                steps=item[2].split()
                if not board.is_valid() or len(steps)%2: continue
                try:
                    board.push_uci(steps[0])
                    key=board.epd()
                    if key in seen: continue
                    for m in steps[1:]:
                        board.push_uci(m)
                except ValueError:
                    continue
                seen.add(key)
                amount+=1
                all_rows.append(item)
        print(motif, amount)
    all_rows.sort(key=lambda t:(t[3],t[0]))
    assert len(all_rows)>5000
    print("Source SHA256", hashlib.sha256(path.read_bytes()).hexdigest())
    save("puzzles.json",all_rows)

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--openings",type=Path)
    parser.add_argument("--puzzles",type=Path)
    args=parser.parse_args()
    if args.openings: openings(args.openings)
    if args.puzzles: problems(args.puzzles)
