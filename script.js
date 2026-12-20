const CONFIG = {
    src: "music.mp3",
    cover: "cover.jpg",
    // 同一时间戳可以写多行（先英文，后中文），会合并显示为双语
    lrc: `
[00:14.050]そっと重ねてみた
[00:14.050]轻轻叠放起来
[00:19.419]だけどもはみ出した
[00:19.419]却有些溢出来
[00:22.879]端の方だけ破った
[00:22.879]只有边缘撕裂了
[00:27.280]だけどあなたはそのままでいいと
[00:27.280]但你觉得这样就好
[00:33.460]散らかった欠片をもう一度繋いで
[00:33.460]把散乱的碎片重新连接
[00:40.350]直してくれた
[00:40.350]为我修好了
[00:42.322]心は紙一重
[00:42.322]心之间一纸之隔
[00:47.618]交わりそうで交わらないものだね
[00:47.618]近乎相互交融实则难以相通
[00:54.320]だからこそ今こんな風に寄り添い合って
[00:54.320]所以现在我想要这样紧紧地依偎
[01:01.511]その心を感じていたい
[01:01.511]感受你的心灵
[01:12.288]いつの日も　明ける明日を待って
[01:12.288]每一天，等待着黎明的到来
[01:18.200]儚い夢に焦がれて
[01:18.200]渴望着那短暂的梦境
[01:21.650]あなたは誰かを今日も想いながら
[01:21.650]你仍旧想起某个人
[01:28.684]胸に抱いた願い　追い続けるのでしょう
[01:28.684]心中抱着的愿望，执着地追寻着
[01:35.787]いつかその声が届きますように
[01:35.787]希望有朝一日能听到你的声音
[01:58.895]もっと　もっと　強くなれたら
[01:58.895]如果我变得更强
[02:05.780]心の奥　ずっとずっと変わりたかった
[02:05.780]要变成心灵深处一直渴望的自己
[02:12.876]今の私はあなたのため何ができるだろう
[02:12.876]现在的我，能为了你做些什么呢？
[02:28.752]触れたら壊れそうなほど
[02:28.752]碰触一下好像就会破碎
[02:35.277]まっすぐな瞳　その奥に見た孤独
[02:35.277]直接地注视，看到了孤独
[02:43.168]握る手が作る服の皺が
[02:43.168]手中握着的皱褶
[02:49.316]その叫びを伝えていた
[02:49.316]传递着他们的呼喊之声
[02:59.941]いつの日も
[02:59.941]每一天
[03:02.186]迷いもがくことを
[03:02.186]经历犹豫和挣扎
[03:05.828]時に抗う強さを
[03:05.828]有时候，需要勇气去抵抗
[03:09.411]あなたは私に教えてくれたね
[03:09.411]就像你曾经教给我一样
[03:16.445]心重ねた日々　知った光と影は
[03:16.445]相互抚慰的日子里
[03:23.477]ずっとこの胸に息づいている
[03:23.477]明暗交替深深植入我心
[03:30.590]何度傷ついても
[03:30.590]不管多少次被伤害
[03:34.087]守り続けた愛が
[03:34.087]保护着的那份爱
[03:37.596]いつかあなたを包みますように
[03:37.596]希望有一天能将你包围
`
};

document.addEventListener("DOMContentLoaded", function () {
    const $ = (id) => document.getElementById(id);
    const intro = $("intro") || document.querySelector(".artistic-text");
    const stage = $("stage");
    const audio = $("audio");
    const cover = $("cover");
    const coverBtn = $("coverBtn");
    const lyricsEl = $("lyrics");
    const progress = $("progress");
    const progressFill = $("progressFill");
    const timeCurrent = $("timeCurrent");
    const timeTotal = $("timeTotal");
    const hint = $("hint");

    const lyrics = parseLrc(CONFIG.lrc);
    let started = false, ended = false, missingAudio = false, activeIndex = -1;
    let lyricNodes = [];
    let lyricTrack = null;
    let introHidden = false;

    audio.src = CONFIG.src;
    cover.src = CONFIG.cover;
    renderLyrics();

    cover.addEventListener("error", () => coverBtn.classList.add("is-missing"));

    const hideIntro = () => {
        if (introHidden || !intro) return;
        introHidden = true;
        intro.hidden = true;
    };

    if (intro) {
        intro.addEventListener("animationend", (event) => {
            if (event.animationName === "introLeave") hideIntro();
        });
    }

    audio.addEventListener("error", () => {
        missingAudio = true;
        hint.textContent = "把音乐文件命名为 music.mp3，放在页面同一目录";
    });

    audio.addEventListener("loadedmetadata", () => {
        missingAudio = false;
        timeTotal.textContent = formatTime(audio.duration);
    });

    audio.addEventListener("timeupdate", () => {
        paintProgress();
        syncLyrics();
    });

    audio.addEventListener("play", () => {
        ended = false;
        document.body.classList.add("is-playing");
        hint.textContent = "Click the cover to pause";
    });

    audio.addEventListener("pause", () => {
        document.body.classList.remove("is-playing");
        if (!audio.ended && !missingAudio) hint.textContent = "Click the cover to resume";
    });

    audio.addEventListener("ended", () => {
        ended = true;
        document.body.classList.remove("is-playing");
        hint.textContent = "Click anywhere to listen again";
    });

    document.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest("#coverBtn, #progress, .lyric-line")) return;
        if (!started) return openPlayer();
        if (ended) replay();
    });

    coverBtn.addEventListener("click", () => {
        if (!started) return openPlayer();
        if (ended) return replay();
        if (audio.paused) audio.play().catch(showPlayError);
        else audio.pause();
    });

    progress.addEventListener("click", (event) => {
        if (!started || !Number.isFinite(audio.duration)) return;
        const rect = progress.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
        ended = false;
        if (audio.paused) audio.play().catch(showPlayError);
    });

    progress.addEventListener("keydown", (event) => {
        if (!started || !Number.isFinite(audio.duration)) return;
        const step = event.shiftKey ? 10 : 5;
        let t = audio.currentTime;
        switch (event.key) {
            case "ArrowRight": t += step; break;
            case "ArrowLeft":  t -= step; break;
            case "Home":       t = 0; break;
            case "End":        t = audio.duration; break;
            default: return;
        }
        event.preventDefault();
        audio.currentTime = Math.min(audio.duration, Math.max(0, t));
    });

    lyricsEl.addEventListener("click", (event) => {
        const line = event.target.closest(".lyric-line");
        if (!line || !line.dataset.time || !started) return;
        audio.currentTime = Number(line.dataset.time);
        ended = false;
        audio.play().catch(showPlayError);
    });

    function openPlayer() {
        started = true;
        document.body.classList.add("is-open");

        if (intro && !introHidden) {
            intro.classList.add("is-leave");
            setTimeout(hideIntro, 800);
        }

        stage.classList.add("is-open");
        stage.setAttribute("aria-hidden", "false");

        if (missingAudio) return;
        audio.play().catch(showPlayError);
    }

    function replay() {
        audio.currentTime = 0;
        ended = false;
        audio.play().catch(showPlayError);
    }

    function showPlayError() {
        hint.textContent = missingAudio
            ? "把音乐文件命名为 music.mp3，放在页面同一目录"
            : "浏览器拦住了播放，再点一次封面";
    }

    function renderLyrics() {
        const track = document.createElement("div");
        track.className = "lyrics-track";

        if (!lyrics.length) {
            track.innerHTML = `<p class="lyric-line is-active is-static">say you love me</p>`;
        } else {
            track.innerHTML = lyrics.map((item) =>
                `<p class="lyric-line" data-time="${item.t}">` +
                item.lines.map((txt, j) =>
                    `<span class="lyric-${j === 0 ? "en" : "zh"}">${esc(txt)}</span>`
                ).join("") +
                `</p>`
            ).join("");
        }
        lyricsEl.appendChild(track);
        lyricTrack = track;
        lyricNodes = [...track.querySelectorAll(".lyric-line")];
    }

    function syncLyrics() {
        if (!lyrics.length || !lyricTrack) return;

        let index = -1;
        for (let i = 0; i < lyrics.length; i++) {
            if (lyrics[i].t <= audio.currentTime + 0.05) index = i;
            else break;
        }
        if (index === activeIndex) return;
        activeIndex = index;

        lyricNodes.forEach((n, i) => n.classList.toggle("is-active", i === index));

        if (index < 0) {
            lyricTrack.style.transform = "translateY(0)";
            return;
        }
        const active = lyricNodes[index];
        const center =
            lyricsEl.clientHeight / 2 - active.offsetTop - active.offsetHeight / 2;
        lyricTrack.style.transform = `translateY(${center}px)`;
    }

    function paintProgress() {
        const duration = audio.duration;
        if (!Number.isFinite(duration) || duration <= 0) return;
        const ratio = audio.currentTime / duration;
        progressFill.style.width = ratio * 100 + "%";
        progress.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
        timeCurrent.textContent = formatTime(audio.currentTime);
        timeTotal.textContent = formatTime(duration);
    }

    function formatTime(seconds) {
        if (!Number.isFinite(seconds)) return "0:00";
        const whole = Math.max(0, Math.floor(seconds));
        return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
    }
});

function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])
    );
}

// 支持"同一时间戳多行"（双语），并兼容字面 \n
function parseLrc(text) {
    const map = new Map();

    String(text || "")
        .replace(/\\n/g, "\n")
        .split(/\r?\n/)
        .forEach((line) => {
            const stamps = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
            if (!stamps.length) return;

            const content = line.replace(/\[[^\]]*\]/g, "").trim();
            if (!content) return;

            stamps.forEach((s) => {
                const t = Number(s[1]) * 60 + Number(s[2]);
                const key = t.toFixed(3);
                if (!map.has(key)) map.set(key, { t, lines: [] });
                map.get(key).lines.push(content);
            });
        });

    return [...map.values()].sort((a, b) => a.t - b.t);
}