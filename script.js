const CONFIG = {
    src: "music.mp3",
    cover: "cover.jpg",
    // 同一时间戳可以写多行（先英文，后中文），会合并显示为双语
    lrc: `
[00:13.600]Don't you know that I want to be more than just your friend
[00:20.493]Holdin' hands is fine, but I've got better things on my mind
[00:27.333]You know it could happen, if you'd only see me in a different light
[00:32.378]Baby when we finally get together, you will see that I was right
[00:39.906]Say you love me, you know that it could be nice
[00:45.257]If you’d only say you love me, don't treat me like I was ice
[00:53.771]Please love me, I'll be yours and you'll be mine
[00:58.079]If you'd only say you love me baby, things would really work out fine
[01:05.825]Don't you know that I want to be more than just your friend
[01:12.248]Holding hands is fine, but I've got better things on my mind
[01:18.970]You know it could happen, if you'd only see me in a different light
[01:24.087]Maybe when we finally get together, you will see that I was right
[01:31.654]Say you love me, you know that it could be nice
[01:37.130]If you’d only say you love me, don't treat me like I was ice
[01:45.366]Please love me, I'll be yours and you'll be mine
[01:50.084]If you'd only say you love me baby, things would really work out fine
[01:57.779]Don't you know I love you baby?
[02:00.707]Don't you know I need you baby?
[02:03.946]Don't you know how much I really care for you, don’t you be mine?
[02:10.329]Don't you know I love you baby?
[02:13.492]Don't you know I need you baby?
[02:16.788]Don't you know how much I really care for you, don’t you be mine?
[02:23.791]Say you love me, you know that it could be nice
[02:28.954]If you’d only say you love me, don't treat me like I was ice
[02:37.287]Please love me, I'll be yours and you'll be mine
[02:41.960]If you'd only say you love me darlin', things would really work out fine
[03:13.820]Ooh baby won't you say you love me
[03:21.016]Baby won't you say that you love me
[03:28.836]Say that you love me
[03:35.383]Say that you love me, love me, love me, love me, love me, yeah
[03:41.310]Don't you know I love you baby?
[03:44.446]Don't you know I need you baby?
[03:47.659]Don't you know how much I really care for you, don’t you be mine?
[03:54.237]Don't you know I love you baby?
[03:57.373]Don't you know I need you baby?
[04:00.558]Don't you know how much I really care for you, would you be mine?
[04:07.120]Don't you know I love you baby?
[04:10.283]Don't you know I need you baby?
[04:13.558]Don't you know how much I really care for you, don’t you be mine?
[04:20.104]Don't you know I love you baby?
[04:23.299]Don't you know I need you baby?
[04:26.549]Don't you know how much I really care for you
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
            : "The browser blocked playback. Click the cover again";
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
