#!/bin/bash
# usage: ./wrap.sh Name "Title" NavKey|auth height [width]
# NavKey = an app artboard name (gets dock + push-over drawer + Ask Pal); auth = bare page.
# width <= 430 = phone board: body/Name.inner is the content, framed with phone header + floating pill + drawer.
# body/Name.html = page content; optional body/Name.js = class methods: init() -> extra state, extra(s) -> extra renderVals.
N=$1; T=$2; A=$3; H=$4; W=${5:-1440}; B=body/$N.html
CSS=/_blob/8c3e00c22f3cc2cf76f72af7f0978675
ic(){ case $1 in
 check) p='<path d="M5 12l4 4 10-10"/>';;
 home) p='<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>';;
 moon) p='<path d="M20 15A8 8 0 1 1 9 4a6 6 0 0 0 11 11z"/>';;
 book) p='<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>';;
 timer) p='<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>';;
 menu) p='<path d="M4 7h16M4 12h10M4 17h16"/>';;
 cam) p='<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';;
 cal) p='<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>';;
 flag) p='<path d="M5 21V4h11l-2 4 2 4H5"/>';;
 note) p='<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>';;
 grid) p='<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>';;
 target) p='<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>';;
 chart) p='<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';;
 gift) p='<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S10 3 7.5 4.5 9 8 12 8s4.5-2 4.5-3.5S12 8 12 8"/>';;
 users) p='<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6"/>';;
 cog) p='<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>';;
 chat) p='<path d="M4 5h16v11H9l-5 4z"/>';;
 esc) p='<path d="M15 6l-6 6 6 6"/>';;
 esac; printf '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>' "$p"; }
dl(){ c=""; [ "$1" = "$A" ] && c=' class="on" aria-current="page"'; printf '<a href="%s.dc.html"%s>%s%s</a>\n' "$1" "$c" "$(ic $2)" "$3"; }
dk(){ c=""; [ "$1" = "$A" ] && c=' class="on" aria-current="page"'; printf '<a href="%s.dc.html"%s>%s<span>%s</span></a>' "$1" "$c" "$(ic $2)" "$3"; }
PH=""; [ "$W" -le 430 ] && PH=1 && B=body/$N.inner
# phone pill targets: phone boards where they exist, desktop boards otherwise
pd(){ c=""; [ "$1" = "$A" ] && c=' class="on" aria-current="page"'; printf '<a href="%s.dc.html"%s>%s<span>%s</span></a>' "$2" "$c" "$(ic $3)" "$4"; }
JS=""; [ -f body/$N.js ] && JS=$(cat body/$N.js)
{
cat <<H1
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>$T</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="$CSS">
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..800&amp;family=Nunito:wght@800;900&amp;display=swap" rel="stylesheet">
<style>body{margin:0;background:#121016}</style>
H1
[ -f body/$N.css ] && { echo '<style>'; cat body/$N.css; echo '</style>'; }
[ -n "$PH" ] && echo '<style>.gp.nav2.phn{width:390px;height:844px}.phn .drawer{width:262px;padding:20px 14px;overflow:auto}.phn .shell{height:844px;min-height:0;overflow:hidden}.phn .shell.open{transform:translateX(246px) scale(.88);border-radius:32px}.phn .shell.open~.dock{transform:translateX(246px) scale(.88);opacity:0;pointer-events:none}.dock.ph{position:absolute;left:12px;right:12px;bottom:12px;width:auto;justify-content:space-between;transition:transform .5s var(--e),opacity .3s}.dock.ph a,.dock.ph button{flex-direction:column;gap:3px;height:56px;padding:0;flex:1;justify-content:center;font-size:11px}.phn .askp{top:auto;left:8px;right:8px;bottom:8px;width:auto;height:70%;animation-name:askup}@keyframes askup{from{transform:translateY(40px);opacity:0}}</style>'
cat <<H1b
</helmet>
H1b
if [ "$A" != "auth" ]; then
echo '<div class="gp nav2'"${PH:+ phn}"'">'
[ -z "$PH" ] && echo '<div class="palwipe" aria-hidden="true"><i></i><img src="/_blob/627984ba6f858787a062d8d664d0b739" alt=""><b>Grind<span>Pal</span></b></div>'
echo '<aside class="drawer" aria-label="All pages">'
echo '<div class="fx" style="gap:10px;padding:0 6px 14px"><i class="av"><i style="background:var(--lav);width:42px;height:42px;font-size:14px">DE</i></i><div class="st" style="gap:0"><b>Demo</b><span class="sm dm">Level 3 · 13 day streak</span></div></div>'
echo '<span class="grp">Today</span>'; dl Dashboard home Today; dl Tonight moon Tonight; dl Work check "My work"; dl Diary cam "Snap diary"
echo '<span class="grp">Plan</span>'; dl Planner cal "Planner &amp; calendar"; dl Exams flag Exams; dl Papers note "Past papers"; dl Goals target Goals
echo '<span class="grp">Learn</span>'; dl Study book "Flashcards &amp; tests"; dl Notes note Notes; dl Technique target "Exam technique"; dl Subjects grid Subjects; dl Focus timer Focus
echo '<span class="grp">You</span>'; dl Progress chart Progress; dl Rewards gift "Pal &amp; rewards"; dl Friends users Friends; dl Settings cog Settings
echo '<button class="dl" style="margin-top:auto" onClick="{{ toggleMenu }}">'"$(ic esc)"'Close menu</button>'
echo '</aside>'
echo '<div class="shell {{ shellClass }}" onClick="{{ shellClick }}">'
if [ -n "$PH" ]; then
echo '<header class="fx sp" style="padding:14px 16px"><a class="logo" href="PhoneToday.dc.html" style="font-size:18px"><img src="/_blob/0d7b82251c22b141b7bc15f6940b3ab0" alt="" style="width:30px;height:30px"><span>Grind<b>Pal</b></span></a><div class="fx" style="gap:6px"><span class="tag" style="height:30px;padding:0 10px" title="AI used today">AI 6/20</span><button class="btn" style="min-height:38px" onClick="{{ toggleAsk }}">'"$(ic chat)"'Ask Pal</button></div></header>'
echo '<main class="st a" style="padding:0 14px 110px;gap:10px">'; cat "$B"; echo '</main>'
echo '</div>'
echo '<nav class="dock ph" aria-label="Main">'"$(pd Dashboard PhoneToday home Today)$(pd Tonight PhoneTonight moon Tonight)$(pd Study Study book Study)$(pd Focus PhoneFocus timer Focus)"'<button onClick="{{ toggleMenu }}" aria-expanded="{{ menuOpen }}">'"$(ic menu)"'<span>Menu</span></button></nav>'
else
echo '<header class="top2"><a class="logo" href="Main.dc.html"><img src="/_blob/0d7b82251c22b141b7bc15f6940b3ab0" alt=""><span>Grind<b>Pal</b></span></a>'
echo '<nav class="dock" aria-label="Main">'"$(dk Dashboard home Today)$(dk Tonight moon Tonight)$(dk Study book Study)$(dk Focus timer Focus)"'<span class="sep"></span><button onClick="{{ toggleMenu }}" aria-expanded="{{ menuOpen }}">'"$(ic menu)"'<span>Menu</span></button></nav>'
echo '<div class="fx"><a class="tag" href="Rewards.dc.html" style="color:var(--tx);height:32px;padding:0 12px">Lv 3 · 108 coins</a><span class="tag" style="height:32px;padding:0 12px" title="AI used today">AI 6/20</span><button class="btn" style="min-height:40px" onClick="{{ toggleAsk }}">'"$(ic chat)"'Ask Pal</button></div></header>'
cat "$B"
echo '</div>'
fi
cat <<'ASK'
<sc-if value="{{ askOpen }}" hint-placeholder-val="{{ false }}">
<aside class="askp" aria-label="Ask Pal">
<div class="fx sp"><div class="fx"><img src="/_blob/0a21770a53b0dd6ea463aee2c057e39f" alt="" style="width:40px"><div class="st" style="gap:0"><b>Ask Pal</b><span class="sm dm">Knows your subjects and tonight's plan</span></div></div><button class="copy" onClick="{{ toggleAsk }}">Close</button></div>
<div class="st" style="gap:10px;flex:1;overflow:auto">
<div class="row" style="align-self:flex-end;background:var(--mint);color:var(--ink);min-height:0;padding:10px 14px;max-width:85%">Why is v = f × λ?</div>
<div class="row" style="min-height:0;padding:12px 14px;max-width:92%;align-items:flex-start"><span class="sm">Each second, f waves pass you, and each is λ long. So the wave moves f × λ metres a second. 50 waves of 4 m is 200 m/s.</span></div>
<div class="fx"><button class="copy">Make 3 flashcards</button><button class="copy">Quiz me</button><button class="copy">Plan my evening</button></div>
</div>
<span class="sm dm">Pal is AI and can make mistakes. Check with your teacher. 6 of 20 questions used today.</span>
<div class="fx"><input class="in" style="flex:1" placeholder="Ask about any topic…" aria-label="Ask Pal"><button class="btn pri" style="min-height:44px">Send</button></div>
</aside>
</sc-if>
ASK
echo '</div>'
else
echo '<div class="gp">'
[ -z "$PH" ] && echo '<div class="palwipe" aria-hidden="true"><i></i><img src="/_blob/627984ba6f858787a062d8d664d0b739" alt=""><b>Grind<span>Pal</span></b></div>'
cat "$B"; echo '</div>'
fi
cat <<H2
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"\$preview":{"width":$W,"height":$H}}'>
class Component extends DCLogic {
constructor(props) { super(props); this.state = Object.assign({ menu: false, ask: false }, this.init ? this.init() : {}); }
renderVals() {
const s = this.state;
const base = {
menuOpen: s.menu, askOpen: s.ask, shellClass: s.menu ? 'open' : '',
toggleMenu: () => this.setState({ menu: !this.state.menu }),
shellClick: () => { if (this.state.menu) this.setState({ menu: false }); },
toggleAsk: () => this.setState({ ask: !this.state.ask })
};
return Object.assign(base, this.extra ? this.extra(s) : {});
}
$JS
}
</script>
</body>
</html>
H2
} > project/$N.dc.html
echo ok $N
