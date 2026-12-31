"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";

type Station = {
  id: string;
  name: string;
  country: string;
  tags: string;
  codec: string;
  bitrate: number;
  streamUrl: string;
  homepage: string;
  favicon?: string;
  source?: string;
  collection?: string;
};

const COUNTRY_CODES: Record<string, string> = {
  "Argentina":"AR", "Australia":"AU", "Austria":"AT", "Azerbaijan":"AZ",
  "Belgium":"BE", "Bolivarian Republic Of Venezuela":"VE", "Brazil":"BR",
  "Bulgaria":"BG", "Canada":"CA", "Chile":"CL", "Colombia":"CO",
  "Costa Rica":"CR", "Cuba":"CU", "Curacao":"CW", "Czechia":"CZ",
  "Denmark":"DK", "Ecuador":"EC", "El Salvador":"SV", "Estonia":"EE",
  "Finland":"FI", "France":"FR", "Germany":"DE", "Greece":"GR",
  "Honduras":"HN", "Hungary":"HU", "Iceland":"IS", "India":"IN",
  "Ireland":"IE", "Italy":"IT", "Jamaica":"JM", "Japan":"JP",
  "Latvia":"LV", "Lithuania":"LT", "Luxembourg":"LU", "Martinique":"MQ",
  "Mexico":"MX", "Morocco":"MA", "New Zealand":"NZ", "Nigeria":"NG",
  "Norway":"NO", "Peru":"PE", "Poland":"PL", "Portugal":"PT",
  "Romania":"RO", "Serbia":"RS", "Slovakia":"SK", "Slovenia":"SI",
  "South Africa":"ZA", "Spain":"ES", "Sweden":"SE", "Switzerland":"CH",
  "Thailand":"TH", "The Dominican Republic":"DO",
  "The Falkland Islands Malvinas":"FK", "The Marshall Islands":"MH",
  "The Netherlands":"NL", "The Republic Of Korea":"KR",
  "The Russian Federation":"RU",
  "The United Kingdom Of Great Britain And Northern Ireland":"GB",
  "The United States Of America":"US",
  "United States":"US", "USA":"US", "UK":"GB",
  "Moldova":"MD", "The Republic Of Moldova":"MD",
  "Türkiye":"TR", "US Virgin Islands":"VI", "Ukraine":"UA", "Uruguay":"UY"
};
const normalizeCountryFilter = (country: string) => ({
  "The United Kingdom Of Great Britain And Northern Ireland": "UK",
  "The United States Of America": "United States",
  "The Netherlands": "Netherlands"
}[country.trim()] || country.trim());

const countryFlag = (country: string, registeredCode = "") => {
  const code = registeredCode || COUNTRY_CODES[country.trim()];
  if (!/^[A-Z]{2}$/i.test(code)) return "";
  return String.fromCodePoint(...code.toUpperCase().split("").map(c => 127397 + c.charCodeAt(0)));
};

export default function Home() {
  const [stations, setStations] = useState<Station[]>([]);
  const [publicStations, setPublicStations] = useState<Station[]>([]);
  const catalogVersionRef = useRef("");
  const [stationLogos, setStationLogos] = useState<Record<string, { logoUrl: string; localLogoUrl: string; fallback: string; countryCode: string }>>({});
  const [query, setQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [exploreMode, setExploreMode] = useState<"geography" | "genre" | "">("");
  const [selectedContinent, setSelectedContinent] = useState("Europe");
  const [genre, setGenre] = useState("All stations");
  const [collectionFilter, setCollectionFilter] = useState<"all" | "gaming" | "web-radio">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState("");
  const [connecting, setConnecting] = useState("");
  const [selectedStationId, setSelectedStationId] = useState("");
  const [shareMenuStationId, setShareMenuStationId] = useState("");
  const sharedAutoStartedRef = useRef("");
  const playTimeoutRef = useRef<number | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const currentStation = stations.find(s => s.id === selectedStationId) || stations.find(s => s.id === playing) || stations.find(s => s.id === connecting) || null;
  const logoForStation = (id: string) => { const station = stations.find(s => s.id === id); return id === "manual-a9679866-3021-470f-9afd-4d6d140b9e9a" ? "/kane-fm.png" : stationLogos[id]?.logoUrl || station?.favicon || ""; };


  const [trackTitle, setTrackTitle] = useState("");

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    const station = currentStation;
    if (!station) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const title = trackTitle.trim() || station.name;

    if ("MediaMetadata" in window) {
      const artworkUrl = logoForStation(station.id);
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: station.name,
        album: "HQ RADIO BROADCAST",
        artwork: artworkUrl
          ? [
              { src: artworkUrl, sizes: "96x96" },
              { src: artworkUrl, sizes: "128x128" },
              { src: artworkUrl, sizes: "256x256" }
            ]
          : []
      });
    }

    try {
      navigator.mediaSession.setActionHandler("play", () => {
        listen(station);
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        const audio = document.getElementById("hq-audio") as HTMLAudioElement | null;
        if (audio) {
          audio.pause();
          setPlaying("");
          setConnecting("");
        }
      });
    } catch {
      // Alcuni browser non supportano tutti i comandi multimediali.
    }

    return () => {
      try {
        navigator.mediaSession.setActionHandler("play", null);
        navigator.mediaSession.setActionHandler("pause", null);
      } catch {
        // Compatibilità con browser che non supportano questi comandi.
      }
    };
  }, [currentStation?.id, playing, trackTitle]);
  const [theme, setTheme] = useState("amber");
  const [themeReady, setThemeReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [catalogUpdating, setCatalogUpdating] = useState(false);
  const [catalogUpdateMessage, setCatalogUpdateMessage] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [visualStyle, setVisualStyle] = useState("cyber");
  const [visualStyleReady, setVisualStyleReady] = useState(false);


  const [sleepMinutes, setSleepMinutes] = useState(30);
  const [sleepRemaining, setSleepRemaining] = useState(0);
  const [sleepTimerActive, setSleepTimerActive] = useState(false);
  useEffect(() => {
    if (!sleepTimerActive || sleepRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setSleepRemaining(previous => {
        if (previous <= 1) {
          window.clearInterval(timer);
          const audio = document.getElementById("hq-audio") as HTMLAudioElement | null;
          audio?.pause();
          if (audio) audio.currentTime = 0;
          setPlaying("");
          setConnecting("");
          setSleepTimerActive(false);
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerActive, sleepRemaining]);

  useEffect(() => {
    const saved = window.localStorage.getItem("hq-radio-theme");
    if (["amber", "midnight", "neon", "vinyl", "forest", "purple", "sunset", "graphite", "warm", "ocean", "ruby", "silver"].includes(saved || "")) setTheme(saved!);
    setThemeReady(true);
  }, []);

  useEffect(() => {
    const savedStyle = window.localStorage.getItem("hq-radio-visual-style");
    const allowedStyles = [
      "cyber", "vinyl", "studio", "cosmic", "tropical",
      "underground", "jazz", "nature", "minimal", "retro"
    ];
    if (allowedStyles.includes(savedStyle || "")) setVisualStyle(savedStyle!);
    setVisualStyleReady(true);
  }, []);

  useEffect(() => {
    if (visualStyleReady) window.localStorage.setItem("hq-radio-visual-style", visualStyle);
  }, [visualStyle, visualStyleReady]);

  useEffect(() => {
    if (themeReady) window.localStorage.setItem("hq-radio-theme", theme);
  }, [theme, themeReady]);





  useEffect(() => {
    if (!currentStation || !playing) {
      setTrackTitle("");
      return;
    }

    let active = true;
    let busy = false;
    let missedChecks = 0;
    const stationName = currentStation.name;
    const stationHomepage = currentStation.homepage || "";
    const streamUrl = currentStation.streamUrl;

    async function loadMetadata() {
      if (busy || !active) return;
      busy = true;
      try {
        const response = await fetch(
          `/api/metadata?url=${encodeURIComponent(streamUrl)}&name=${encodeURIComponent(stationName)}&homepage=${encodeURIComponent(stationHomepage)}`,
          { cache: "no-store" }
        );
        if (!response.ok) {
          missedChecks++;
          if (missedChecks >= 2 && active) setTrackTitle("");
          return;
        }
        const data = await response.json();
        if (active && typeof data.title === "string" && data.title.trim()) {
          missedChecks = 0;
          setTrackTitle(data.title.trim());
        } else {
          missedChecks++;
          if (missedChecks >= 2 && active) setTrackTitle("");
        }
      } catch {
        missedChecks++;
      if (missedChecks >= 2 && active) setTrackTitle("");
      } finally {
        busy = false;
      }
    }

    setTrackTitle("");
    loadMetadata();
    const interval = window.setInterval(loadMetadata, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [playing, currentStation?.id, currentStation?.streamUrl]);



  const [libraryUrls, setLibraryUrls] = useState<string[]>([]);
  const [personalStations, setPersonalStations] = useState<Station[]>([]);
  const [personalLibraryReady, setPersonalLibraryReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hq-radio-library");
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setPersonalStations(parsed.filter((item): item is Station =>
            !!item && typeof item === "object" &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            typeof item.streamUrl === "string"
          ));
        }
      }
    } catch {
      console.error("Impossibile caricare My Library.");
    } finally {
      setPersonalLibraryReady(true);
    }
  }, []);

  useEffect(() => {
    if (personalLibraryReady) {
      window.localStorage.setItem("hq-radio-library", JSON.stringify(personalStations));
    }
  }, [personalStations, personalLibraryReady]);
  const [favoriteUrls, setFavoriteUrls] = useState<string[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hq-radio-favorites");
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every(item => typeof item === "string")) setFavoriteUrls(parsed);
      }
    } catch {
      console.error("Impossibile caricare i preferiti salvati.");
    } finally {
      setFavoritesReady(true);
    }
  }, []);

  useEffect(() => {
    if (favoritesReady) window.localStorage.setItem("hq-radio-favorites", JSON.stringify(favoriteUrls));
  }, [favoriteUrls, favoritesReady]);

  const [savingUrl, setSavingUrl] = useState("");
  const [addRadioOpen, setAddRadioOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualStreamUrl, setManualStreamUrl] = useState("");
  const [manualHomepage, setManualHomepage] = useState("");
  const [manualCountry, setManualCountry] = useState("");
  const [manualGenre, setManualGenre] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [country, setCountry] = useState("All countries");
  const [quality, setQuality] = useState("All streams");
  const countries = useMemo(() => Array.from(new Set(stations.map(s => normalizeCountryFilter(s.country)).filter(Boolean))).sort(), [stations]);
  const genres = ["All stations", "Rock", "Metal", "Hard Rock", "Alternative", "Pop", "Dance / EDM", "House", "Techno", "Trance", "Jazz", "Blues", "Ambient", "Lounge / Chillout", "Hip Hop / Rap", "Reggae", "Soul / Funk", "Country", "Folk", "Sport"];

  const continentCountries: Record<string, string[]> = {
    "Europe": [
      "Austria", "Azerbaijan", "Belgium", "Bulgaria", "Czechia", "Denmark",
      "Estonia", "Finland", "France", "Germany", "Greece", "Hungary",
      "Iceland", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg",
      "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Serbia",
      "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland",
      "UK", "Ukraine", "The Republic Of Moldova", "The Russian Federation"
    ],
    "North America & Caribbean": [
      "Canada", "United States", "Mexico", "Cuba", "Jamaica", "Curacao",
      "Martinique", "The Dominican Republic", "US Virgin Islands",
      "Honduras", "El Salvador"
    ],
    "South America": [
      "Argentina", "Bolivarian Republic Of Venezuela", "Brazil", "Chile",
      "Colombia", "Ecuador", "Peru", "Uruguay",
      "The Falkland Islands Malvinas"
    ],
    "Asia": [
      "India", "Japan", "Thailand", "Türkiye", "The Republic Of Korea"
    ],
    "Africa": ["Morocco", "Nigeria", "South Africa"],
    "Oceania": [
      "Australia", "New Zealand", "The Marshall Islands"
    ]
  };

  useEffect(() => {
    fetch("/api/logos")
      .then(response => {
        if (!response.ok) throw new Error("Loghi non disponibili");
        return response.json();
      })
      .then(data => {
        const mapped: Record<string, { logoUrl: string; localLogoUrl: string; fallback: string; countryCode: string }> = {};
        for (const logo of data.logos || []) {
          if (typeof logo.id === "string") {
            mapped[logo.id] = {
              logoUrl: typeof logo.logoUrl === "string" ? logo.logoUrl : "",
              localLogoUrl: typeof logo.localLogoUrl === "string" ? logo.localLogoUrl : "",
              fallback: typeof logo.fallback === "string" ? logo.fallback : "pending_review",
              countryCode: typeof logo.countryCode === "string" ? logo.countryCode : ""
            };
          }
        }
        setStationLogos(mapped);
      })
      .catch(() => setStationLogos({}));
  }, []);

  useEffect(() => {
    async function loadCatalog() {
      try {
        const response = await fetch("/api/stations");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Catalog unavailable");
        catalogVersionRef.current = typeof data.version === "string" ? data.version : "";
        setPublicStations((data.stations || []) as Station[]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Catalog unavailable");
      } finally {
        setLoading(false);
      }
    }
    loadCatalog();
  }, []);

  async function checkCatalogUpdates() {
    if (catalogUpdating) return;
    setCatalogUpdating(true);
    setCatalogUpdateMessage("Checking catalog...");
    try {
      const versionResponse = await fetch("/api/stations?versionOnly=1", { cache: "no-store" });
      if (!versionResponse.ok) throw new Error("Version check failed");
      const versionData = await versionResponse.json();

      if (typeof versionData.version !== "string") throw new Error("Invalid catalog version");

      if (versionData.version === catalogVersionRef.current && catalogVersionRef.current) {
        setCatalogUpdateMessage("Catalog is already up to date.");
        return;
      }

      const catalogResponse = await fetch("/api/stations?refresh=1", { cache: "no-store" });
      const catalogData = await catalogResponse.json();
      if (!catalogResponse.ok) throw new Error(catalogData.error || "Catalog update failed");

      catalogVersionRef.current = typeof catalogData.version === "string"
        ? catalogData.version
        : versionData.version;
      setPublicStations((catalogData.stations || []) as Station[]);
      setCatalogUpdateMessage("Catalog successfully updated.");
    } catch {
      setCatalogUpdateMessage("Unable to check for catalog updates. Please try again.");
    } finally {
      setCatalogUpdating(false);
    }
  }

  useEffect(() => {
    if (!personalLibraryReady) return;
    setLibraryUrls(personalStations.map(s => s.streamUrl).filter(Boolean));
    const combined = new Map<string, Station>();
    for (const s of [...publicStations, ...personalStations]) {
      if (s.streamUrl) combined.set(s.streamUrl, s);
    }
    setStations(Array.from(combined.values()));
  }, [publicStations, personalStations, personalLibraryReady]);

  useEffect(() => {
    const sharedId = new URLSearchParams(window.location.search).get("station");
    if (!sharedId || !personalLibraryReady || stations.length === 0) return;
    if (sharedAutoStartedRef.current === sharedId) return;

    const station = stations.find(item => item.id === sharedId);

    if (!station) {
      setSaveMessage("This station is no longer available in the catalog, or it belongs to another user's personal library.");
      return;
    }

    sharedAutoStartedRef.current = sharedId;
    setShowResults(true);
    setSelectedStationId(station.id);
    setSaveMessage(`Opening ${station.name}…`);
    listen(station);
    setQuery(station.name);
  }, [stations, personalLibraryReady]);

  const results = useMemo(() => stations.filter(s => {
    const text = [s.name, s.country, s.tags, s.codec].join(" ").toLowerCase();
    const matchesText = text.includes(query.toLowerCase());
    const normalizeGenre = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    const genreAliases: Record<string, string[]> = {
      "Rock": ["rock"], "Metal": ["metal"], "Hard Rock": ["hard rock", "hardrock"],
      "Alternative": ["alternative", "alt rock", "alternative rock"], "Pop": ["pop"],
      "Dance / EDM": ["dance", "edm", "electronic dance", "electro"], "House": ["house", "deep house", "progressive house"],
      "Techno": ["techno", "minimal techno"], "Trance": ["trance", "uplifting trance", "psytrance", "psy trance"],
      "Jazz": ["jazz"], "Blues": ["blues"], "Ambient": ["ambient", "atmospheric"],
      "Lounge / Chillout": ["lounge", "chillout", "chill out", "downtempo"], "Hip Hop / Rap": ["hip hop", "hiphop", "rap"],
      "Reggae": ["reggae", "ska", "dub"], "Soul / Funk": ["soul", "funk", "motown"],
      "Country": ["country", "bluegrass"], "Folk": ["folk", "acoustic", "singer songwriter"],
      "Sport": ["sport", "sports"]
    };
    const normalizedTags = normalizeGenre(s.tags || "");
    const aliases = genreAliases[genre] || [genre.toLowerCase()];
    const matchesGenre = genre === "All stations" || aliases.some(alias => normalizedTags.includes(normalizeGenre(alias)));
    const matchesCountry = country === "All countries" || normalizeCountryFilter(s.country) === country;
    const codec = (s.codec || "").toUpperCase();
    const minBitrate = codec === "AAC" ? 128 : 192;
    const matchesQuality = quality === "All streams" || s.bitrate >= minBitrate;
    const matchesCollection = collectionFilter === "all" || s.collection === collectionFilter;
    return matchesText && matchesGenre && matchesCountry && matchesQuality && matchesCollection;
  }), [stations, query, genre, country, quality, collectionFilter]);

  const savedStations = useMemo(() => personalStations.filter(s => {
    const text = [s.name, s.country, s.tags, s.codec].join(" ").toLowerCase();
    return text.includes(libraryQuery.trim().toLowerCase());
  }), [personalStations, libraryQuery]);

  const favoriteStations = useMemo(() => stations.filter(s => favoriteUrls.includes(s.streamUrl)), [stations, favoriteUrls]);

  function stationShareUrl(s: Station) {
    const url = new URL("https://www.hqradiobroadcast.app/");
    url.searchParams.set("station", s.id);
    return url.toString();
  }

  function listen(s: Station) {
    setQuery("");
    const audio = document.getElementById("hq-audio") as HTMLAudioElement | null;
    if (!audio) return;

    const clearPlayTimeout = () => {
      if (playTimeoutRef.current !== null) {
        window.clearTimeout(playTimeoutRef.current);
        playTimeoutRef.current = null;
      }
    };

    const showPlayError = (stationId: string, message: string) => {
      if (audio.dataset.stationId !== stationId) return;
      clearPlayTimeout();
      setPlaying("");
      setConnecting("");
      setError(message);
    };

    clearPlayTimeout();

    // Pausa della stazione attualmente in riproduzione.
    if (selectedStationId === s.id && playing === s.id && !audio.paused) {
      audio.pause();
      setPlaying("");
      setConnecting("");
      return;
    }

    // Ripresa della stessa sorgente, inclusi i flussi gestiti da hls.js.
    if (
      selectedStationId === s.id &&
      audio.dataset.stationId === s.id &&
      audio.paused &&
      (Boolean(audio.src) || hlsRef.current !== null)
    ) {
      setError("");
      setConnecting(s.id);
      audio.play().catch(() => {
        showPlayError(s.id, "Impossibile riprendere questa radio. Controlla il flusso o riprova.");
      });
      return;
    }

    // Chiude l'eventuale sessione HLS precedente prima di cambiare stazione.
    hlsRef.current?.destroy();
    hlsRef.current = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();

    setSelectedStationId(s.id);
    setError("");
    setPlaying("");
    setConnecting(s.id);
    audio.dataset.stationId = s.id;
    audio.dataset.isPlaying = "false";

    playTimeoutRef.current = window.setTimeout(() => {
      if (audio.dataset.stationId === s.id && audio.dataset.isPlaying !== "true") {
        hlsRef.current?.destroy();
        hlsRef.current = null;
        audio.pause();
        setPlaying("");
        setConnecting("");
        setError("La radio non ha iniziato a riprodurre entro 12 secondi. Il flusso potrebbe non essere disponibile.");
      }
      playTimeoutRef.current = null;
    }, 12000);

    const startPlayback = () => {
      if (audio.dataset.stationId !== s.id) return;
      audio.play().catch(() => {
        showPlayError(s.id, "Impossibile avviare questa radio. Controlla il flusso o riprova.");
      });
    };

    const isHls = /\.m3u8(?:$|[?#])/i.test(s.streamUrl);

    if (isHls && !audio.canPlayType("application/vnd.apple.mpegurl") && Hls.isSupported()) {
      const hls = new Hls();
      hlsRef.current = hls;

      hls.on(Hls.Events.MEDIA_ATTACHED, () => {
        if (audio.dataset.stationId === s.id) hls.loadSource(s.streamUrl);
      });

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (audio.dataset.stationId === s.id) startPlayback();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal || audio.dataset.stationId !== s.id) return;
        clearPlayTimeout();
        hls.destroy();
        if (hlsRef.current === hls) hlsRef.current = null;
        setPlaying("");
        setConnecting("");
        setError("Il flusso HLS non è riproducibile. Controlla il flusso o riprova.");
      });

      hls.attachMedia(audio);
      return;
    }

    if (isHls && !audio.canPlayType("application/vnd.apple.mpegurl") && !Hls.isSupported()) {
      showPlayError(s.id, "Questo browser non supporta la riproduzione HLS di questa radio.");
      return;
    }

    audio.src = s.streamUrl;
    audio.load();
    startPlayback();
  }

  function toggleFavorite(s: Station) {
    setFavoriteUrls(previous => previous.includes(s.streamUrl) ? previous.filter(url => url !== s.streamUrl) : [...previous, s.streamUrl]);
    setSaveMessage(favoriteUrls.includes(s.streamUrl) ? "Removed from favorites." : "Added to favorites.");
  }

  function saveStation(s: Station) {
    setSaveMessage("");
    setPersonalStations(previous => {
      if (previous.some(item => item.streamUrl === s.streamUrl)) {
        setSaveMessage("Radio già presente in My Library.");
        return previous;
      }
      setSaveMessage("Radio salvata in My Library!");
      return [...previous, { ...s }];
    });
    setLibraryUrls(previous => previous.includes(s.streamUrl) ? previous : [...previous, s.streamUrl]);
  }

  function addManualStation() {
    const name = manualName.trim();
    const streamUrl = manualStreamUrl.trim();
    const homepageInput = manualHomepage.trim();
    const homepage = homepageInput ? (/^https?:\/\//i.test(homepageInput) ? homepageInput : `https://${homepageInput}`) : "";
    if (!name || !streamUrl) {
      setSaveMessage("Inserisci il nome della radio e l URL dello streaming.");
      return;
    }
    if (personalStations.some(item => item.streamUrl === streamUrl)) {
      setSaveMessage("Questa radio è già presente in My Library.");
      return;
    }
    const station: Station = {
      id: `personal-${Date.now()}`,
      name,
      country: manualCountry.trim(),
      tags: manualGenre.trim(),
      streamUrl,
      codec: "",
      bitrate: 0,
      homepage,
      favicon: homepage ? new URL("/favicon.ico", homepage).toString() : "",
      source: "manual"
    };
    setPersonalStations(previous => [...previous, station]);
    setLibraryUrls(previous => previous.includes(streamUrl) ? previous : [...previous, streamUrl]);
    setManualName("");
    setManualStreamUrl("");
    setManualHomepage("");
    setManualCountry("");
    setManualGenre("");
    setSaveMessage("Radio aggiunta a My Library. Streaming non ancora verificato.");
  }

  function removeStation(s: Station) {
    if (!window.confirm("Confermi la rimozione di questa stazione da My Library?")) return;
    setPersonalStations(previous => previous.filter(item => item.streamUrl !== s.streamUrl));
    setLibraryUrls(previous => previous.filter(url => url !== s.streamUrl));
    setSaveMessage("Radio rimossa da My Library.");
  }



  const themePresets: Record<string, { label: string; background: string; accent: string; soft: string; backgroundImage: string; swatch: string }> = {
    amber: {
      label: "Solar Amber", background: "#0a0d12", accent: "#fcd34d", soft: "#fde68a",
      backgroundImage: "radial-gradient(ellipse at 80% 10%, #76501d55, transparent 42%), linear-gradient(145deg, #0a0d12, #17130c 65%, #090b10)",
      swatch: "linear-gradient(135deg,#17130c,#fcd34d)"
    },
    midnight: {
      label: "Midnight Ocean", background: "#071521", accent: "#38bdf8", soft: "#bae6fd",
      backgroundImage: "radial-gradient(ellipse at 80% 0%, #07598566, transparent 48%), radial-gradient(ellipse at 10% 85%, #17255488, transparent 45%), linear-gradient(145deg,#030712,#071521 55%,#0c1e35)",
      swatch: "linear-gradient(135deg,#030712,#075985)"
    },
    neon: {
      label: "Neon Club", background: "#10091b", accent: "#e879f9", soft: "#f5d0fe",
      backgroundImage: "radial-gradient(ellipse at 85% 12%, #a21caf66, transparent 40%), radial-gradient(ellipse at 5% 90%, #4c1d9566, transparent 42%), linear-gradient(145deg,#090611,#180b26)",
      swatch: "linear-gradient(135deg,#180b26,#e879f9)"
    },
    vinyl: {
      label: "Vinyl Room", background: "#17110d", accent: "#d6a56d", soft: "#f1d6b5",
      backgroundImage: "radial-gradient(ellipse at 75% 5%, #854d2766, transparent 42%), radial-gradient(ellipse at 15% 90%, #42271977, transparent 48%), linear-gradient(145deg,#100d0b,#21170f)",
      swatch: "linear-gradient(135deg,#21170f,#d6a56d)"
    },
    forest: {
      label: "Forest Signal", background: "#0b1711", accent: "#4ade80", soft: "#bbf7d0",
      backgroundImage: "radial-gradient(ellipse at 80% 0%, #16653466, transparent 44%), radial-gradient(ellipse at 0% 85%, #14532d66, transparent 42%), linear-gradient(145deg,#07110c,#0b2117)",
      swatch: "linear-gradient(135deg,#07110c,#4ade80)"
    },
    purple: {
      label: "Purple Frequency", background: "#160d26", accent: "#c084fc", soft: "#e9d5ff",
      backgroundImage: "radial-gradient(ellipse at 80% 5%, #7e22ce66, transparent 45%), radial-gradient(ellipse at 5% 90%, #4c1d9566, transparent 44%), linear-gradient(145deg,#0d0918,#211033)",
      swatch: "linear-gradient(135deg,#160d26,#c084fc)"
    },
    sunset: {
      label: "Sunset Radio", background: "#21101a", accent: "#fb923c", soft: "#fed7aa",
      backgroundImage: "radial-gradient(ellipse at 80% 0%, #ea580c66, transparent 44%), radial-gradient(ellipse at 5% 90%, #be123c66, transparent 45%), linear-gradient(145deg,#160c18,#321323)",
      swatch: "linear-gradient(135deg,#321323,#fb923c)"
    },
    graphite: {
      label: "Pure Graphite", background: "#16191e", accent: "#d1d5db", soft: "#f3f4f6",
      backgroundImage: "radial-gradient(ellipse at 80% 0%, #64748b33, transparent 45%), linear-gradient(145deg,#101318,#202630 60%,#11151a)",
      swatch: "linear-gradient(135deg,#101318,#d1d5db)"
    },
    warm: {
      label: "Warm Light", background: "#211914", accent: "#fbbf24", soft: "#fde68a",
      backgroundImage: "radial-gradient(ellipse at 85% 0%, #b4530966, transparent 45%), radial-gradient(ellipse at 0% 90%, #78350f66, transparent 45%), linear-gradient(145deg,#17120f,#302016)",
      swatch: "linear-gradient(135deg,#302016,#fbbf24)"
    },
    ocean: {
      label: "Electric Ocean", background: "#071521", accent: "#22d3ee", soft: "#a5f3fc",
      backgroundImage: "radial-gradient(ellipse at 80% 5%, #0891b266, transparent 45%), linear-gradient(145deg,#06111d,#092536 65%,#071521)",
      swatch: "linear-gradient(135deg,#06111d,#22d3ee)"
    },
    ruby: {
      label: "Ruby Pulse", background: "#260d15", accent: "#fb7185", soft: "#fecdd3",
      backgroundImage: "radial-gradient(ellipse at 85% 5%, #be123c66, transparent 45%), radial-gradient(ellipse at 5% 90%, #7f1d1d66, transparent 45%), linear-gradient(145deg,#170910,#2b101c)",
      swatch: "linear-gradient(135deg,#260d15,#fb7185)"
    },
    silver: {
      label: "Silver Platinum", background: "#16191e", accent: "#d1d5db", soft: "#f3f4f6",
      backgroundImage: "radial-gradient(ellipse at 80% 0%, #94a3b833, transparent 45%), linear-gradient(145deg,#11151b,#252a32)",
      swatch: "linear-gradient(135deg,#16191e,#d1d5db)"
    }
  };
  const themeColors = themePresets[theme] ?? themePresets.amber;

  const visualPresets: Record<string, { label: string; background: string }> = {
    cyber: {
      label: "Cyber Club",
      background: "radial-gradient(ellipse at 50% 20%, #7e22ce88, transparent 48%), linear-gradient(135deg,#090016,#16052e 55%,#02040c)"
    },
    vinyl: {
      label: "Vinyl Lounge",
      background: "radial-gradient(circle at 50% 50%, #854d27aa, transparent 45%), linear-gradient(135deg,#100b08,#302014,#080706)"
    },
    studio: {
      label: "Studio Modern",
      background: "radial-gradient(ellipse at 80% 10%,#64748b66,transparent 45%), linear-gradient(145deg,#101827,#263447,#090e17)"
    },
    cosmic: {
      label: "Cosmic Radio",
      background: "radial-gradient(ellipse at 20% 30%,#7c3aed88,transparent 35%), radial-gradient(ellipse at 80% 70%,#2563eb77,transparent 40%), linear-gradient(135deg,#030014,#10072b)"
    },
    tropical: {
      label: "Tropical FM",
      background: "radial-gradient(ellipse at 80% 15%,#facc1577,transparent 35%), radial-gradient(ellipse at 15% 80%,#16a34a88,transparent 40%), linear-gradient(145deg,#052e27,#075e55,#071a22)"
    },
    underground: {
      label: "Underground",
      background: "radial-gradient(ellipse at 50% 0%,#dc262666,transparent 40%), linear-gradient(145deg,#090909,#241014,#050505)"
    },
    jazz: {
      label: "Jazz Club",
      background: "radial-gradient(ellipse at 50% 10%,#b4530977,transparent 45%), linear-gradient(145deg,#120d0a,#302016,#080706)"
    },
    nature: {
      label: "Nature Sound",
      background: "radial-gradient(ellipse at 80% 15%,#4ade8066,transparent 45%), linear-gradient(145deg,#06150d,#123323,#050d09)"
    },
    minimal: {
      label: "Minimal White",
      background: "radial-gradient(ellipse at 50% 0%,#ffffffaa,transparent 55%), linear-gradient(145deg,#f8fafc,#e2e8f0,#cbd5e1)"
    },
    retro: {
      label: "Retro 80s",
      background: "radial-gradient(ellipse at 20% 20%,#ec489977,transparent 40%), radial-gradient(ellipse at 80% 80%,#06b6d477,transparent 40%), linear-gradient(135deg,#170b35,#301047,#09051c)"
    }
  };


  const visualArtwork = (() => {
    switch (visualStyle) {
      case "cyber":
        return <div className="absolute inset-0 overflow-hidden bg-[#090016]" aria-hidden="true">
          <div className="absolute inset-0 opacity-40" style={{backgroundImage:"linear-gradient(#a855f733 1px,transparent 1px),linear-gradient(90deg,#a855f733 1px,transparent 1px)",backgroundSize:"38px 38px",transform:"perspective(300px) rotateX(28deg) scale(1.5)"}}/>
          <div className="absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-fuchsia-400/70 shadow-[0_0_45px_#d946ef88,inset_0_0_35px_#a855f755] sm:h-64 sm:w-64"/>
          <div className="absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-300/70 sm:h-44 sm:w-44"/>
          <div className="absolute inset-x-0 bottom-16 flex h-20 items-end justify-center gap-2 opacity-90">{[25,55,80,42,95,60,35,75,48,90,30,65,85,40,70,50,95,35,60,80].map((h,i)=><span key={i} className="w-2 rounded-t bg-fuchsia-400 shadow-[0_0_12px_#e879f9]" style={{height:`${h}%`}}/>)}</div>
        </div>;
      case "vinyl":
        return <div className="absolute inset-0 overflow-hidden bg-[#100b08]" aria-hidden="true">
          <div className="absolute -right-10 -top-20 h-80 w-80 rounded-full border-[22px] border-[#754522] bg-[repeating-radial-gradient(circle,#17110d_0px,#17110d_5px,#3b281b_6px,#17110d_8px)] shadow-2xl sm:h-96 sm:w-96"/>
          <div className="absolute right-24 top-20 h-24 w-24 rounded-full border-[12px] border-[#b77936] bg-[#d6a34a] shadow-[0_0_25px_#b7793688]"/>
          <div className="absolute bottom-8 left-10 h-2 w-48 rotate-[-18deg] rounded-full bg-[#c4a47b] shadow-[0_0_12px_#d6a34a]"/>
          <div className="absolute bottom-10 left-16 h-28 w-28 rounded-full border border-[#b77936]/50"/>
          <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-[#a16207]/20 to-transparent"/>
        </div>;
      case "studio":
        return <div className="absolute inset-0 overflow-hidden bg-[#101827]" aria-hidden="true">
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-slate-500/30 to-transparent"/>
          <div className="absolute left-[12%] top-8 h-32 w-1 rounded-full bg-slate-300/50"/>
          <div className="absolute left-[9%] top-7 h-8 w-8 rounded-full border-2 border-slate-300 bg-slate-700 shadow-lg"/>
          <div className="absolute left-[9%] top-16 h-24 w-8 rounded-full border border-slate-400/60 bg-slate-700/70"/>
          <div className="absolute bottom-8 left-[8%] right-[8%] h-28 rounded-xl border border-slate-400/40 bg-gradient-to-b from-slate-600 to-slate-950 shadow-2xl"/>
          <div className="absolute bottom-20 left-[12%] right-[12%] flex justify-around">{Array.from({length:12},(_,i)=><div key={i} className="flex flex-col items-center gap-2"><div className="h-10 w-3 rounded-full bg-slate-800 ring-1 ring-slate-400/50"/><div className="h-2 w-5 rounded bg-cyan-300/70"/></div>)}</div>
          <div className="absolute bottom-12 left-[15%] right-[15%] flex gap-2">{Array.from({length:8},(_,i)=><div key={i} className="h-1 flex-1 rounded bg-cyan-300/60"/>)}</div>
        </div>;
      case "cosmic":
        return <div className="absolute inset-0 overflow-hidden bg-[#030014]" aria-hidden="true">
          <div className="absolute inset-0" style={{background:"radial-gradient(ellipse at 30% 45%,#7c3aed88,transparent 35%),radial-gradient(ellipse at 75% 55%,#2563eb88,transparent 35%)"}}/>
          {Array.from({length:65},(_,i)=><i key={i} className="absolute h-1 w-1 rounded-full bg-white" style={{left:`${(i*37)%100}%`,top:`${(i*53)%95}%`,opacity:.35+(i%6)/10}}/>)}
          <div className="absolute right-[18%] top-[15%] h-36 w-36 rounded-full bg-gradient-to-br from-violet-300 via-purple-600 to-indigo-950 shadow-[0_0_60px_#8b5cf688] sm:h-48 sm:w-48"/>
          <div className="absolute right-[8%] top-[40%] h-12 w-64 rotate-[-25deg] rounded-full border-[10px] border-cyan-300/50 shadow-[0_0_30px_#38bdf8]"/>
          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-indigo-950 to-transparent"/>
        </div>;
      case "tropical":
        return <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#f59e0b] via-[#0e7490] to-[#052e27]" aria-hidden="true">
          <div className="absolute right-[20%] top-10 h-28 w-28 rounded-full bg-yellow-200 shadow-[0_0_65px_#fde68a]"/>
          <div className="absolute bottom-0 inset-x-0 h-1/2 bg-gradient-to-t from-[#052e27] via-[#0f766e]/70 to-transparent"/>
          <svg viewBox="0 0 1000 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M0 220 Q180 160 350 220 T700 210 T1000 190 V300 H0Z" fill="#064e3b" opacity=".8"/>
            <path d="M0 255 Q200 205 400 255 T800 240 T1000 250 V300 H0Z" fill="#0f766e"/>
            <path d="M120 300 Q160 180 100 85 M120 170 Q50 75 20 100 M120 170 Q150 60 230 75 M120 200 Q45 150 0 175 M120 200 Q190 130 260 145" fill="none" stroke="#052e27" strokeWidth="13" strokeLinecap="round"/>
            <path d="M860 300 Q820 180 890 75 M870 170 Q790 75 740 90 M870 160 Q920 60 990 85 M870 200 Q800 145 750 155 M870 200 Q940 130 1000 150" fill="none" stroke="#052e27" strokeWidth="12" strokeLinecap="round"/>
          </svg>
        </div>;
      case "underground":
        return <div className="absolute inset-0 overflow-hidden bg-[#090909]" aria-hidden="true">
          <div className="absolute inset-0 opacity-50" style={{backgroundImage:"repeating-linear-gradient(90deg,transparent 0 65px,#ffffff0a 66px 68px),repeating-linear-gradient(0deg,transparent 0 65px,#ffffff0a 66px 68px)"}}/>
          <div className="absolute left-1/2 top-0 h-full w-1/3 -translate-x-1/2 bg-gradient-to-b from-red-700/40 via-red-950/10 to-transparent blur-2xl"/>
          <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-red-950/70 to-transparent"/>
          <div className="absolute bottom-12 left-[12%] right-[12%] flex h-28 items-end justify-around border-b-2 border-red-500/60">{Array.from({length:16},(_,i)=><div key={i} className="w-3 bg-red-600/70 shadow-[0_0_14px_#dc2626]" style={{height:`${25+(i*29)%75}%`}}/>)}</div>
          <div className="absolute left-1/2 top-10 h-2 w-2 -translate-x-1/2 rounded-full bg-red-400 shadow-[0_0_60px_25px_#dc262655]"/>
        </div>;
      case "jazz":
        return <div className="absolute inset-0 overflow-hidden bg-[#160d08]" aria-hidden="true">
          <div className="absolute left-1/2 top-[-50%] h-[150%] w-[65%] -translate-x-1/2 bg-gradient-to-b from-amber-200/30 via-amber-500/10 to-transparent" style={{clipPath:"polygon(35% 0,65% 0,100% 100%,0 100%)"}}/>
          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black to-transparent"/>
          <svg viewBox="0 0 1000 300" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path d="M520 65 C600 50 640 100 610 150 C585 190 535 160 550 130 C565 100 600 125 580 145 M550 130 L490 230 M580 145 L640 230 M490 230 L470 250 M640 230 L660 250" fill="none" stroke="#d6a34a" strokeWidth="13" strokeLinecap="round"/>
            <circle cx="550" cy="70" r="13" fill="#d6a34a"/>
            <path d="M250 250 Q320 190 390 250 M210 260 H430" fill="none" stroke="#8b5e34" strokeWidth="8"/>
          </svg>
          <div className="absolute bottom-8 left-8 flex gap-2">{[1,2,3,4,5].map(i=><div key={i} className="h-2 w-2 rounded-full bg-amber-300/70"/>)}</div>
        </div>;
      case "nature":
        return <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#7dd3a7] via-[#285b42] to-[#071b12]" aria-hidden="true">
          <div className="absolute right-[18%] top-8 h-20 w-20 rounded-full bg-amber-100/80 blur-[1px] shadow-[0_0_55px_#bbf7d0]"/>
          <svg viewBox="0 0 1000 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M0 230 L180 70 L350 230 L540 95 L760 245 L900 100 L1000 200 V300 H0Z" fill="#22543d"/>
            <path d="M0 260 Q200 150 400 255 T800 230 T1000 250 V300 H0Z" fill="#14532d"/>
            <path d="M0 285 Q220 220 450 280 T1000 270 V300 H0Z" fill="#052e16"/>
            <path d="M180 70 L150 105 L195 95 L220 110Z M540 95 L510 130 L550 120 L575 135Z" fill="#d1fae5" opacity=".8"/>
          </svg>
          <div className="absolute bottom-10 left-[12%] h-24 w-1 rounded-full bg-emerald-200/50"/>
          <div className="absolute bottom-28 left-[9%] h-10 w-10 rounded-full bg-emerald-300/40 blur-xl"/>
        </div>;
      case "minimal":
        return <div className="absolute inset-0 overflow-hidden bg-[#f4f5f2]" aria-hidden="true">
          <div className="absolute inset-0 bg-gradient-to-br from-white via-[#eef1f0] to-[#dce3e2]"/>
          <div className="absolute right-[12%] top-[12%] h-48 w-48 rounded-full border border-slate-300/70 sm:h-64 sm:w-64"/>
          <div className="absolute right-[17%] top-[20%] h-36 w-36 rounded-full border border-slate-400/50 sm:h-48 sm:w-48"/>
          <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-slate-200/80 to-transparent"/>
          <div className="absolute left-[8%] top-[22%] h-1 w-24 bg-slate-400"/>
          <div className="absolute left-[8%] top-[30%] h-1 w-14 bg-slate-300"/>
        </div>;
      case "retro":
        return <div className="absolute inset-0 overflow-hidden bg-[#170b35]" aria-hidden="true">
          <div className="absolute inset-0 opacity-60" style={{backgroundImage:"linear-gradient(#ec489755 1px,transparent 1px),linear-gradient(90deg,#06b6d455 1px,transparent 1px)",backgroundSize:"34px 34px",transform:"perspective(220px) rotateX(48deg) scale(1.6)",transformOrigin:"bottom"}}/>
          <div className="absolute left-1/2 top-[18%] h-36 w-36 -translate-x-1/2 rounded-full bg-gradient-to-b from-yellow-200 via-pink-500 to-purple-700 shadow-[0_0_55px_#ec4899aa]" style={{clipPath:"polygon(0 0,100% 0,100% 100%,0 100%)"}}/>
          <div className="absolute left-1/2 top-[18%] h-36 w-36 -translate-x-1/2 rounded-full" style={{background:"repeating-linear-gradient(to bottom,transparent 0 10px,#170b35 11px 15px)"}}/>
          <div className="absolute bottom-10 left-1/2 h-1 w-3/4 -translate-x-1/2 bg-cyan-400 shadow-[0_0_25px_#22d3ee]"/>
          <div className="absolute bottom-16 left-[12%] h-20 w-20 rotate-45 border-2 border-pink-400/70"/>
        </div>;
      default:
        return <div className="absolute inset-0 bg-gradient-to-br from-violet-950 to-slate-950" aria-hidden="true"/>;
    }
  })();

  return <main style={{ backgroundColor: themeColors.background, backgroundImage: themeColors.backgroundImage, "--theme-accent": themeColors.accent, "--theme-soft": themeColors.soft } as React.CSSProperties} className="min-h-screen pb-28 sm:pb-24 text-white">
    <audio id="hq-audio"
      onPlaying={(e) => {
        const audio = e.currentTarget;
        if (playTimeoutRef.current !== null) {
          window.clearTimeout(playTimeoutRef.current);
          playTimeoutRef.current = null;
        }
        audio.dataset.isPlaying = "true";
        setPlaying(audio.dataset.stationId || "");
        setConnecting("");
        setError("");
      }}
      onError={(e) => {
        const audio = e.currentTarget;
        if (playTimeoutRef.current !== null) {
          window.clearTimeout(playTimeoutRef.current);
          playTimeoutRef.current = null;
        }
        setPlaying("");
        setConnecting("");
        setError("Impossibile riprodurre questa radio. Il flusso potrebbe non essere disponibile.");
      }}
    />
    <header className="border-b border-white/10 px-6 py-5">
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <img src="/icons/icon-192.png" alt="HQ Radio Broadcast logo" className="h-10 w-10 shrink-0 rounded-xl border-2 border-[var(--theme-accent)] object-cover shadow-[0_0_12px_var(--theme-accent)]" />
        <div className="min-w-0">
          <strong className="block text-sm font-bold tracking-[0.16em] text-white sm:text-base">HQ RADIO BROADCAST</strong>
          <span className="mt-1 block text-sm font-semibold tracking-wide text-[var(--theme-soft)]">The World Is Your Radio.</span>
          <span className="mt-1 block text-[10px] font-medium tracking-[0.12em] text-slate-400 sm:text-xs">FREE. CLEAN. NO ADS. JUST RADIO.</span>
        </div>
        <div className="relative ml-auto"><button type="button" onClick={() => setSettingsOpen(open => !open)} aria-label="Settings" aria-expanded={settingsOpen} className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-xl text-slate-200 transition hover:border-[var(--theme-accent)]" title="Settings">⚙</button>{settingsOpen && <div className="absolute right-0 top-12 z-50 w-60 rounded-xl border border-white/15 bg-[#151a22] p-4 shadow-2xl"><h2 className="mb-3 text-sm font-semibold text-white">Settings</h2><label className="mb-3 block text-xs text-slate-400">Appearance · Choose your atmosphere</label><div className="grid grid-cols-2 gap-2">{Object.entries(themePresets).map(([key, preset]) => <button key={key} type="button" onClick={() => setTheme(key)} aria-pressed={theme === key} className={`flex min-h-16 items-center gap-2 rounded-xl border p-2 text-left transition hover:-translate-y-0.5 ${theme === key ? "border-[var(--theme-accent)] bg-white/10 ring-1 ring-[var(--theme-accent)]/40" : "border-white/10 bg-black/20 hover:border-white/30"}`}><span className="h-9 w-9 shrink-0 rounded-lg border border-white/15 shadow-inner" style={{ background: preset.swatch }} /><span className="min-w-0"><span className="block text-xs font-semibold leading-tight text-white">{preset.label}</span>{theme === key && <span className="mt-1 block text-[10px] text-[var(--theme-soft)]">Selected ✓</span>}</span></button>)}</div><label htmlFor="hq-visual-style" className="mb-2 mt-4 block text-xs text-slate-400">Visual Environment</label>
        <select id="hq-visual-style" value={visualStyle} onChange={e => setVisualStyle(e.target.value)} className="w-full rounded-lg border border-white/15 bg-[#0a0d12] px-3 py-2 text-sm text-white">
          {Object.entries(visualPresets).map(([key, preset]) => (
            <option key={key} value={key}>{preset.label}</option>
          ))}
        </select><div className="mt-4 border-t border-white/10 pt-3"><button type="button" onClick={() => void checkCatalogUpdates()} disabled={catalogUpdating} className="w-full rounded-lg border border-[var(--theme-accent)]/50 bg-white/5 px-3 py-2 text-sm text-white transition hover:bg-white/10 disabled:opacity-50">{catalogUpdating ? "Checking..." : "Check catalog updates"}</button>{catalogUpdateMessage && <p className="mt-2 text-xs text-slate-400">{catalogUpdateMessage}</p>}</div></div>}</div>
      </div>
    </header>
    <section className="mx-auto max-w-7xl px-6 pt-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4 shadow-sm sm:p-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-2 sm:h-16 sm:w-16">
          {currentStation && logoForStation(currentStation.id) ? <img src={logoForStation(currentStation.id)} alt={`Logo ${currentStation.name}`} className="h-full w-full object-contain" onError={e => { const img = e.currentTarget; const local = stationLogos[currentStation.id]?.localLogoUrl; if (local && !img.dataset.localFallback) { img.dataset.localFallback = "1"; img.src = local; return; } if (currentStation.source === "manual" && currentStation.homepage && !img.dataset.googleFallback) { img.dataset.googleFallback = "1"; img.src = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(currentStation.homepage)}&sz=128`; return; } img.style.display = "none"; const fallback = img.parentElement?.querySelector("[data-now-playing-fallback]") as HTMLElement | null; if (fallback) fallback.style.display = "flex"; }} /> : null}<span data-now-playing-fallback className={`h-full w-full items-center justify-center ${currentStation && logoForStation(currentStation.id) ? "hidden" : "flex"}`}>{currentStation ? countryFlag(currentStation.country, stationLogos[currentStation.id]?.countryCode || "") || <span className="text-xl font-black text-[var(--theme-soft)]">HQ</span> : <img src="/icons/hq-radio-broadcast-logo.png" alt="HQ Radio Broadcast" className="h-full w-full object-contain" />}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--theme-soft)]">Now Playing</p>
          {currentStation ? <><h2 className="truncate text-xl font-semibold sm:text-2xl">{currentStation.name}</h2>{trackTitle && <p className="mt-1 truncate text-base font-medium text-white">{trackTitle.includes(" - ") ? <><span className="text-[var(--theme-soft)]">{trackTitle.split(" - ")[0]}</span><span> — {trackTitle.split(" - ").slice(1).join(" - ")}</span></> : trackTitle}</p>}<p className="mt-1 text-sm text-slate-400">{currentStation.country || "Country unavailable"} · {currentStation.codec || "Codec n/a"} · {currentStation.bitrate > 0 ? currentStation.bitrate : "Bitrate sconosciuto"}{currentStation.bitrate ? " kbps" : ""}</p>{connecting === currentStation.id && <div role="status" aria-live="polite" className="mt-3 flex items-center gap-3"><div className="flex h-6 items-center gap-1" aria-hidden="true">{[0,1,2,3,4].map(n => <span key={n} className="hq-stream-bar" />)}</div><div><p className="text-sm font-medium text-[var(--theme-accent)]">Connecting to radio...</p><p className="text-xs text-slate-400">Preparing your HQ audio stream. Just a moment.</p></div></div>}{connecting === currentStation.id ? <p className="mt-2 text-xs font-semibold tracking-wider text-[var(--theme-accent)]">● CONNECTING</p> : playing === currentStation.id ? <p className="mt-2 text-xs font-semibold tracking-wider text-[var(--theme-soft)]">● LIVE RADIO</p> : null}</> : <><h2 className="text-lg font-medium text-slate-300">No station playing</h2><p className="mt-1 text-sm text-slate-500">Choose a station and press Listen to start streaming.</p></>}
        </div>
        {currentStation && <div className="flex shrink-0 items-center gap-2">
          <button type="button" aria-label="Play or resume" title="Play / Resume" onClick={() => { if (playing !== currentStation.id) listen(currentStation); }} disabled={playing === currentStation.id || connecting === currentStation.id} className="rounded-xl bg-[var(--theme-accent)] px-3 py-2 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-40">Play</button>
          <button type="button" aria-label="Pause" title="Pause" onClick={() => { const audio = document.getElementById("hq-audio") as HTMLAudioElement | null; if (audio && playing === currentStation.id) { audio.pause(); setPlaying(""); setConnecting(""); } }} disabled={playing !== currentStation.id} className="rounded-xl border border-white/15 px-3 py-2 text-sm text-white transition hover:bg-white/5 disabled:opacity-40">Pause</button>
          <button onClick={() => {
          const audio = document.getElementById("hq-audio") as HTMLAudioElement | null;
          if (playTimeoutRef.current !== null) {
            window.clearTimeout(playTimeoutRef.current);
            playTimeoutRef.current = null;
          }
          hlsRef.current?.destroy();
          hlsRef.current = null;
          if (audio) {
            audio.pause();
            audio.currentTime = 0;
            audio.removeAttribute("src");
            audio.dataset.isPlaying = "false";
            audio.load();
          }
          setPlaying("");
          setConnecting("");
          setError("");
          setTrackTitle("");
        }} className="rounded-xl border border-white/15 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/5">Stop</button></div>}
        <div className="mt-1 flex w-full basis-full flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.04]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5 text-[var(--theme-soft)]" aria-hidden="true">
                <circle cx="12" cy="13" r="8"/>
                <path d="M12 9v4l2.5 1.5M9 2h6M12 2v3"/>
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Sleep Timer</p>
              <p className="text-xs text-slate-400">Stop playback automatically</p>
            </div>
          </div>
          {!sleepTimerActive ? <>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Sleep timer duration" value={sleepMinutes} onChange={e => setSleepMinutes(Number(e.target.value))} className="rounded-lg border border-white/15 bg-[#111720] px-3 py-2 text-sm text-white">
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
              <button type="button" onClick={() => { setSleepRemaining(sleepMinutes * 60); setSleepTimerActive(true); }} className="rounded-lg border border-[var(--theme-accent)]/40 bg-[var(--theme-accent)]/10 px-4 py-2 text-sm font-semibold text-[var(--theme-soft)] transition hover:bg-[var(--theme-accent)]/20">Start timer</button>
            </div>
          </> : <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-sm tabular-nums text-white">
                <span className="text-[var(--theme-accent)]">● </span>
                {String(Math.floor(sleepRemaining / 60)).padStart(2, "0")}:{String(sleepRemaining % 60).padStart(2, "0")} remaining
              </span>
              <button type="button" onClick={() => { setSleepTimerActive(false); setSleepRemaining(0); }} className="rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/5">Cancel timer</button>
            </div>
          </>}
        </div>
      </div>
    </section>
    <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10">
      <div role="img" aria-label={visualPresets[visualStyle]?.label || "Radio visual environment"} className="relative mb-10 flex h-56 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 shadow-2xl sm:h-72" style={{ backgroundImage: visualPresets[visualStyle]?.background || visualPresets.cyber.background, backgroundPosition: "center", backgroundSize: "cover" }}>
        {visualArtwork}
        <div className={`absolute inset-0 ${visualStyle === "minimal" ? "bg-white/10" : "bg-black/10"}`} />
        <div className={`absolute bottom-5 left-6 text-xs font-semibold uppercase tracking-[.3em] drop-shadow-lg sm:text-sm ${visualStyle === "minimal" ? "text-slate-800" : "text-white"}`}>
          {`${visualPresets[visualStyle]?.label || "HQ Radio"} · The World, in High Quality`}
        </div>
      </div>
      <p className="mb-5 text-xs uppercase tracking-widest text-[var(--theme-soft)]">Live radio catalog</p>
      <h1 className="text-5xl font-semibold sm:text-7xl">The world sounds <span className="text-[var(--theme-accent)]">better</span> here.</h1>
      <p className="mt-6 max-w-2xl leading-7 text-slate-400">Discover radio stations around the world with declared bitrate of at least 192 kbps.</p>
      <input value={query} onChange={e => { setQuery(e.target.value); setShowResults(true); }} onKeyDown={e => { if (e.key === "Enter") setShowResults(true); }} placeholder="Search stations, countries or genres..." className="mt-8 w-full rounded-xl border border-white/10 bg-white/5 px-5 py-4 outline-none focus:border-amber-300 sm:max-w-2xl" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <button type="button"
          onClick={() => { setCollectionFilter("web-radio"); setCountry("All countries"); setGenre("All stations"); setQuality("All streams"); setQuery(""); setShowResults(true); setExploreMode(""); }}
          aria-pressed={collectionFilter === "web-radio"}
          className={`group relative min-h-40 overflow-hidden rounded-2xl border p-6 text-left transition hover:-translate-y-1 hover:shadow-xl ${collectionFilter === "web-radio" ? "border-[var(--theme-accent)] bg-amber-500/15" : "border-white/15 bg-gradient-to-br from-amber-500/20 via-orange-900/30 to-slate-950"}`}>
          <span className="absolute -right-3 -top-5 text-8xl opacity-20" aria-hidden="true">🌐</span>
          <span className="relative block text-xs font-semibold tracking-[.25em] text-amber-200">CURATED INTERNATIONAL STREAMS</span>
          <span className="relative mt-3 block text-3xl font-semibold text-white">Web Radio</span>
          <span className="relative mt-2 block text-sm text-slate-300">Radio Paradise, KEXP and selected international web stations.</span>
          <span className="relative mt-5 inline-block rounded-lg border border-amber-200/30 bg-black/20 px-4 py-2 text-sm font-semibold text-amber-100">{stations.filter(s => s.collection === "web-radio").length} streams · Explore →</span>
        </button>
        <button type="button"
          onClick={() => { setCollectionFilter("gaming"); setCountry("All countries"); setGenre("All stations"); setQuality("All streams"); setQuery(""); setShowResults(true); setExploreMode(""); }}
          aria-pressed={collectionFilter === "gaming"}
          className={`group relative min-h-40 overflow-hidden rounded-2xl border p-6 text-left transition hover:-translate-y-1 hover:shadow-xl ${collectionFilter === "gaming" ? "border-[var(--theme-accent)] bg-purple-500/15" : "border-white/15 bg-gradient-to-br from-purple-500/20 via-indigo-900/30 to-slate-950"}`}>
          <span className="absolute -right-3 -top-5 text-8xl opacity-20" aria-hidden="true">🎮</span>
          <span className="relative block text-xs font-semibold tracking-[.25em] text-purple-200">GAMES · SIMULATORS · RETRO</span>
          <span className="relative mt-3 block text-3xl font-semibold text-white">Gaming Radio</span>
          <span className="relative mt-2 block text-sm text-slate-300">Simulator radios, video game music, chiptune and retro soundtracks.</span>
          <span className="relative mt-5 inline-block rounded-lg border border-purple-200/30 bg-black/20 px-4 py-2 text-sm font-semibold text-purple-100">{stations.filter(s => s.collection === "gaming").length} streams · Explore →</span>
        </button>
      </div>
      {collectionFilter !== "all" && <button type="button"
        onClick={() => { setCollectionFilter("all"); setShowResults(true); }}
        className="mt-4 rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-300 hover:border-[var(--theme-accent)]">
        Show all radio stations
      </button>}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <button type="button"
          onClick={() => setExploreMode(exploreMode === "geography" ? "" : "geography")}
          aria-expanded={exploreMode === "geography"}
          className="group relative min-h-44 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-cyan-500/20 via-blue-900/30 to-slate-950 p-6 text-left transition hover:-translate-y-1 hover:border-[var(--theme-accent)] hover:shadow-xl">
          <span className="absolute -right-5 -top-8 text-8xl opacity-20" aria-hidden="true">🌍</span>
          <span className="relative block text-xs font-semibold tracking-[.25em] text-cyan-200">EXPLORE THE WORLD</span>
          <span className="relative mt-3 block text-3xl font-semibold text-white">Geography</span>
          <span className="relative mt-2 block text-sm text-slate-300">Explore radio by continent and country.</span>
          <span className="relative mt-5 inline-block rounded-lg border border-cyan-200/30 bg-black/20 px-4 py-2 text-sm font-semibold text-cyan-100">{exploreMode === "geography" ? "Close exploration −" : "Explore countries →"}</span>
        </button>
        <button type="button"
          onClick={() => setExploreMode(exploreMode === "genre" ? "" : "genre")}
          aria-expanded={exploreMode === "genre"}
          className="group relative min-h-44 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-fuchsia-500/20 via-purple-900/30 to-slate-950 p-6 text-left transition hover:-translate-y-1 hover:border-[var(--theme-accent)] hover:shadow-xl">
          <span className="absolute -right-3 -top-5 text-8xl opacity-20" aria-hidden="true">♫</span>
          <span className="relative block text-xs font-semibold tracking-[.25em] text-fuchsia-200">FIND YOUR SOUND</span>
          <span className="relative mt-3 block text-3xl font-semibold text-white">Genre</span>
          <span className="relative mt-2 block text-sm text-slate-300">Discover stations by musical style.</span>
          <span className="relative mt-5 inline-block rounded-lg border border-fuchsia-200/30 bg-black/20 px-4 py-2 text-sm font-semibold text-fuchsia-100">{exploreMode === "genre" ? "Close exploration −" : "Explore genres →"}</span>
        </button>
      </div>

      {exploreMode === "geography" && <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[.2em] text-[var(--theme-soft)]">GEOGRAPHY</p>
            <h2 className="mt-1 text-2xl font-semibold">Choose a continent</h2>
          </div>
          <span className="text-sm text-slate-400">{countries.length} countries in the catalog</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.keys(continentCountries).map(continent => (
            <button key={continent} type="button"
              onClick={() => setSelectedContinent(continent)}
              className={`rounded-xl border px-3 py-4 text-left text-sm font-semibold transition ${selectedContinent === continent ? "border-[var(--theme-accent)] bg-[var(--theme-accent)]/10 text-[var(--theme-soft)]" : "border-white/10 bg-black/10 text-slate-200 hover:border-white/30"}`}>
              {continent}
            </button>
          ))}
        </div>
        <h3 className="mb-3 mt-6 text-sm font-semibold text-slate-300">{selectedContinent} · Select a country</h3>
        <div className="flex flex-wrap gap-2">
          {countries.filter(countryName => continentCountries[selectedContinent]?.includes(countryName)).map(countryName => (
            <button key={countryName} type="button"
              onClick={() => { setCountry(countryName); setGenre("All stations"); setQuery(""); setShowResults(true); setExploreMode(""); }}
              className={`rounded-full border px-3 py-2 text-sm transition ${country === countryName ? "border-[var(--theme-accent)] bg-[var(--theme-accent)]/15 text-[var(--theme-soft)]" : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-[var(--theme-accent)]"}`}>
              {countryFlag(countryName)} {countryName}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setCountry("All countries"); setShowResults(true); setExploreMode(""); }}
          className="mt-5 rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-300 hover:border-[var(--theme-accent)]">
          Show all countries
        </button>
      </div>}

      {exploreMode === "genre" && <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[.2em] text-[var(--theme-soft)]">GENRE</p>
        <h2 className="mb-5 mt-1 text-2xl font-semibold">What do you want to hear?</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {genres.filter(item => item !== "All stations").map((item, index) => (
            <button key={item} type="button"
              onClick={() => { setGenre(item); setCountry("All countries"); setQuery(""); setShowResults(true); setExploreMode(""); }}
              className={`rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--theme-accent)] ${genre === item ? "border-[var(--theme-accent)] bg-[var(--theme-accent)]/10 text-[var(--theme-soft)]" : "border-white/10 bg-black/10 text-white"}`}>
              <span className="mb-2 block text-xl" aria-hidden="true">{["🎸","🤘","⚡","🎧","🎤","🪩","🏠","🔊","🌌","🎷","🎺","🌿","🌙","🎙️","🌴","🎹","🤠","🪕","⚽"][index] || "♫"}</span>
              <span className="text-sm font-semibold">{item}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setGenre("All stations"); setShowResults(true); setExploreMode(""); }}
          className="mt-5 rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-300 hover:border-[var(--theme-accent)]">
          Show all genres
        </button>
      </div>}

      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setLibraryOpen(v => !v)} aria-expanded={libraryOpen} className="rounded-lg border border-white/15 px-3 py-2 text-sm">♡ My Library ({personalStations.length})</button>
        <button onClick={() => setInfoOpen(v => !v)} aria-expanded={infoOpen} className="rounded-lg border border-white/15 px-3 py-2 text-sm">ⓘ INFO</button>
        <button onClick={() => setFavoritesOpen(v => !v)} aria-expanded={favoritesOpen} className="rounded-lg border border-white/15 px-3 py-2 text-sm">♥ Favorites ({favoriteStations.length})</button>
        <button onClick={() => setAddRadioOpen(v => !v)} aria-expanded={addRadioOpen} className="rounded-lg border border-white/15 px-3 py-2 text-sm">＋ Add radio</button>
        <a href="https://buymeacoffee.com/HQradiobroadcast" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm font-semibold text-amber-200 shadow-sm transition hover:border-amber-300 hover:bg-amber-300/20 hover:shadow-[0_0_14px_rgba(252,211,77,0.18)]">☕ Support us</a>
      </div>
    </section>
    <section className="mx-auto max-w-7xl px-6 pb-20">
      {filtersOpen && <>
      <h2 className="mb-5 text-3xl font-semibold">Explore by sound</h2>
      <div className="mb-5 flex flex-wrap gap-3">
        <label className="text-sm text-slate-300">Country
          <select value={country} onChange={e => { setCountry(e.target.value); setShowResults(true); }} className="ml-2 rounded-lg border border-white/10 bg-[#151a22] px-3 py-2">
            <option>All countries</option>
            {countries.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-300">Quality
          <select value={quality} onChange={e => { setQuality(e.target.value); setShowResults(true); }} className="ml-2 rounded-lg border border-white/10 bg-[#151a22] px-3 py-2">
            <option value="High quality">High quality (AAC ≥128 / others ≥192 kbps)</option>
            <option value="All streams">All streams</option>
          </select>
        </label>
      </div>
      <div className="mb-8 flex flex-wrap items-center gap-4">
        {(() => { const iconFiles: Record<string, string> = { "Rock": "rock", "Metal": "metal", "Hard Rock": "hard-rock", "Alternative": "alternative", "Pop": "pop", "Dance / EDM": "dance-edm", "House": "house", "Techno": "techno", "Trance": "trance", "Jazz": "jazz", "Blues": "blues", "Ambient": "ambient", "Lounge / Chillout": "lounge-chillout", "Hip Hop / Rap": "hip-hop-rap", "Reggae": "reggae", "Soul / Funk": "soul-funk", "Country": "country", "Folk": "folk", "Sport": "sport" }; const icon = iconFiles[genre]; return <div className="flex min-w-0 items-center gap-3 rounded-xl border border-amber-300/30 bg-white/[0.04] p-2">
          {icon ? <img src={`/genres/${icon}.svg`} alt="" className="h-11 w-11 shrink-0 rounded-lg object-contain" /> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--theme-accent)]/10 text-xl text-[var(--theme-soft)]">◎</span>}
          <label className="flex min-w-0 flex-col gap-1"><span className="text-[10px] uppercase tracking-widest text-slate-500">Explore by sound</span><select value={genre} onChange={e => { setGenre(e.target.value); setShowResults(true); }} className="max-w-full cursor-pointer bg-transparent pr-8 text-sm font-semibold text-white outline-none [&>option]:bg-[#151a22] [&>option]:text-white">{genres.map(g => <option key={g} value={g}>{g}</option>)}</select></label>
        </div>; })()}
        <p className="text-xs text-slate-500">{genre === "All stations" ? "All genres" : `Genre: ${genre}`}</p>
      </div>
      </>}
      {loading && showResults && <p className="text-slate-400">Loading radio catalog...</p>}
      {error && <p className="mb-5 text-[var(--theme-soft)]">{error}</p>}
      {!loading && !error && <p className="mb-5 text-sm text-slate-500">{results.length} stations found · quality filter based on directory-declared bitrate</p>}
      {saveMessage && <p role="status" className="mb-4 text-sm text-[var(--theme-soft)]">{saveMessage}</p>}
      {favoritesOpen && <section className="mb-10 rounded-2xl border border-amber-300/20 bg-[var(--theme-accent)]/[0.04] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-semibold">♥ Favorites</h3>
          <span className="text-sm text-slate-400">{favoriteStations.length} stations saved</span>
        </div>
        {favoriteStations.length > 0 ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{favoriteStations.map(s => <article key={s.streamUrl} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="min-w-0"><p className="truncate font-semibold">{s.name}</p><p className="text-xs text-slate-400">{s.country || "Unknown country"} · {s.bitrate} kbps</p></div>
          <div className="flex shrink-0 flex-col gap-2"><button onClick={() => listen(s)} className="rounded-lg border border-white/15 px-3 py-2 text-xs">▶ Listen</button><button onClick={() => toggleFavorite(s)} className="rounded-lg border border-red-400/30 px-3 py-2 text-xs text-red-300">♥ Remove</button></div>
        </article>)}</div> : <p className="py-3 text-sm text-slate-400">No favorites yet. Add a station using the heart button in the catalog.</p>}
      </section>}

      {infoOpen && <section className="mb-10 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">ⓘ INFO — Add Your Own Radio</h2>
          <button type="button" onClick={() => setInfoOpen(false)} className="rounded-lg border border-white/15 px-3 py-2 text-sm">Close</button>
        </div>
        <div className="max-w-4xl space-y-5 text-sm leading-6 text-slate-300">
          <div>
            <h3 className="mb-1 font-semibold text-[var(--theme-soft)]">1. Find a direct audio stream</h3>
            <p>Use the radio station’s official website and look for its live stream. You need a direct audio streaming URL, not just the station’s homepage. Stream links may end in .mp3 or .aac, but some valid streams use other URL formats.</p>
          </div>
          <div>
            <h3 className="mb-1 font-semibold text-[var(--theme-soft)]">2. Ask an AI assistant for help</h3>
            <p>Copy the prompt below into ChatGPT or another AI assistant. Always verify the result: an AI may find outdated links, so never assume a stream is working until you test it.</p>
            <button type="button" onClick={() => { const prompt = "Find the official direct audio streaming URL for [RADIO STATION NAME]. Prefer a stable, high-quality MP3 or AAC stream. Provide the direct stream URL, audio format and bitrate if verifiable, the official homepage, and a source confirming the stream is official. Do not invent URLs. If you cannot verify a working direct stream, clearly say so."; void navigator.clipboard.writeText(prompt).then(() => setSaveMessage("AI prompt copied to clipboard.")).catch(() => setSaveMessage("Copy failed. Please select and copy the AI prompt manually.")); }} className="mt-3 rounded-lg bg-[var(--theme-accent)] px-4 py-2 font-semibold text-black">Copy AI prompt</button>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <p className="mb-2 font-semibold text-white">AI prompt</p>
            <p className="select-text">Find the official direct audio streaming URL for [RADIO STATION NAME]. Prefer a stable, high-quality MP3 or AAC stream. Provide the direct stream URL, audio format and bitrate if verifiable, the official homepage, and a source confirming the stream is official. Do not invent URLs. If you cannot verify a working direct stream, clearly say so.</p>
          </div>
          <div>
            <h3 className="mb-1 font-semibold text-[var(--theme-soft)]">3. Add the station to My Library</h3>
            <p>Open My Library, select Add radio, and enter the station name and direct stream URL. Add the official homepage if you know it; this helps the app try to retrieve the station’s favicon. Then save the station and press Listen to test it.</p>
          </div>
          <div>
            <h3 className="mb-1 font-semibold text-[var(--theme-soft)]">4. About station logos</h3>
            <p>The app first tries the website favicon and then Google Favicon as a fallback for manually added stations. A favicon is a small website icon and may not be the station’s official logo. If neither source provides an image, the app displays its built-in fallback.</p>
          </div>
          <p className="text-xs text-slate-500">Please add only streams you are allowed to access. Stream availability, format and bitrate may change; always test the station after adding it.</p>
        </div>
      </section>}

      {libraryOpen && <section className="mb-10 rounded-2xl border border-amber-300/20 bg-[var(--theme-accent)]/[0.04] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-semibold">♥ My Library</h3>
          <span className="text-sm text-slate-400">{personalStations.length} stations saved</span>
        </div>

        {addRadioOpen && <form onSubmit={e => { e.preventDefault(); void addManualStation(); }} className="mb-5 rounded-xl border border-white/10 bg-black/20 p-4">
          <h4 className="mb-3 font-semibold text-[var(--theme-soft)]">＋ Add a station manually</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <input required value={manualName} onChange={e => setManualName(e.target.value)} placeholder="Station name *" className="min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300" />
            <input required type="url" value={manualStreamUrl} onChange={e => setManualStreamUrl(e.target.value)} placeholder="Direct stream URL * (https://...)" className="min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300" />
            <input type="url" value={manualHomepage} onChange={e => setManualHomepage(e.target.value)} placeholder="Official website (optional)" className="min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300" />
            <input value={manualCountry} onChange={e => setManualCountry(e.target.value)} placeholder="Country (optional)" className="min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300" />
            <input value={manualGenre} onChange={e => setManualGenre(e.target.value)} placeholder="Genre (optional, e.g. Jazz)" className="min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300" />
            <button type="submit" disabled={!!savingUrl} className="rounded-lg bg-[var(--theme-accent)] px-4 py-3 text-sm font-bold text-black disabled:opacity-60">{savingUrl ? "Please wait..." : "＋ Add to My Library"}</button>
          </div>
          <p className="mt-3 text-xs text-slate-500">Enter the direct audio stream URL, not just the radio website. The stream is saved as unverified.</p>
        </form>}
        {libraryUrls.length > 0 && <input value={libraryQuery} onChange={e => setLibraryQuery(e.target.value)} placeholder="Search your library by station, country or genre..." className="mb-4 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-amber-300" />}
        {savedStations.length > 0 ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{savedStations.map(s => <article key={s.streamUrl} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="flex min-w-0 items-center gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] p-1">{logoForStation(s.id) || s.favicon ? <img src={logoForStation(s.id) || s.favicon || ""} alt={`Logo ${s.name}`} className="h-full w-full object-contain" loading="lazy" onError={e => { const img = e.currentTarget; const local = stationLogos[s.id]?.localLogoUrl; if (local && !img.dataset.localFallback) { img.dataset.localFallback = "1"; img.src = local; return; } if (s.source === "manual" && s.homepage && !img.dataset.googleFallback) { img.dataset.googleFallback = "1"; img.src = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(s.homepage)}&sz=128`; return; } img.style.display = "none"; const fallback = img.parentElement?.querySelector("[data-library-logo-fallback]") as HTMLElement | null; if (fallback) fallback.style.display = "flex"; }} /> : null}<span data-library-logo-fallback className={`h-full w-full items-center justify-center ${logoForStation(s.id) || s.favicon ? "hidden" : "flex"}`}>{countryFlag(s.country, stationLogos[s.id]?.countryCode || "") || <span className="font-bold text-[var(--theme-soft)]">{s.name.slice(0, 2).toUpperCase()}</span>}</span></div><div className="min-w-0"><p className="truncate font-medium">{s.name}</p><p className="mt-1 text-xs text-slate-400">{s.country || "Country unavailable"} · {s.bitrate > 0 ? `${s.bitrate} kbps` : "Bitrate sconosciuto"}</p><p className="mt-1 truncate text-xs text-slate-500">{s.tags || "Genre not specified"}</p></div></div>
          <div className="flex shrink-0 flex-col gap-2">
            <button onClick={() => listen(s)} className="rounded-lg bg-[var(--theme-accent)] px-4 py-2 text-sm font-semibold text-black">{playing === s.id ? "Pause" : "Listen"}</button>
            <button onClick={() => removeStation(s)} className="rounded-lg border border-red-400/30 px-3 py-2 text-xs text-red-300">Remove from My Library</button>
          </div>
        </article>)}</div> : <p className="py-3 text-sm text-slate-400">{libraryUrls.length === 0 ? "Your My Library is empty. Save a station from the catalog or add one manually." : "No saved stations match this search."}</p>}
      </section>}
      {showResults && <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">{results.map((s, i) => <article key={s.id || s.name + i} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
        <div className="mb-5 flex h-16 w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-2">
          {logoForStation(s.id) ? (
            <img src={logoForStation(s.id)} alt={`Logo ${s.name}`} className="h-full w-full object-contain" loading="lazy" onError={e => { const img = e.currentTarget; const local = stationLogos[s.id]?.localLogoUrl; if (local && !img.dataset.localFallback) { img.dataset.localFallback = "1"; img.src = local; return; } if (s.source === "manual" && s.homepage && !img.dataset.googleFallback) { img.dataset.googleFallback = "1"; img.src = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(s.homepage)}&sz=128`; return; } img.style.display = "none"; const fallback = img.parentElement?.querySelector("[data-logo-fallback]") as HTMLElement | null; if (fallback) fallback.style.display = "flex"; }} />
          ) : null}
          <span data-logo-fallback className={`h-full w-full items-center justify-center ${logoForStation(s.id) ? "hidden" : "flex"}`}>
            {countryFlag(s.country, stationLogos[s.id]?.countryCode || "") ? (
              <span className="text-3xl" title={s.country}>{countryFlag(s.country, stationLogos[s.id]?.countryCode || "")}</span>
            ) : (
              <span className="text-xl font-bold text-[var(--theme-soft)]">{s.name.slice(0, 2).toUpperCase()}</span>
            )}
          </span>
        </div>
        <h3 className="font-semibold">{s.name}</h3>
        <p className="mt-1 text-sm text-slate-400">{s.country || "Country unavailable"}</p>
        <p className="mt-3 line-clamp-2 text-xs text-slate-500">{s.tags || "Genre not specified"}</p>
        <p className="mt-4 text-sm text-slate-300">{s.bitrate > 0 ? `${s.bitrate} kbps` : "Bitrate sconosciuto"} · {s.codec || "Codec n/a"}</p>
        <button onClick={() => listen(s)} className="mt-4 w-full rounded-lg bg-[var(--theme-accent)] px-4 py-3 text-sm font-semibold text-black">{playing === s.id ? "Pause" : "Listen"}</button>
        <button onClick={() => toggleFavorite(s)} disabled={savingUrl === s.streamUrl} className="mt-2 w-full rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-200 disabled:cursor-wait disabled:opacity-60">{savingUrl === s.streamUrl ? "Please wait..." : favoriteUrls.includes(s.streamUrl) ? "♥ Remove from Favorites" : "♡ Add to Favorites"}</button>

        <button onClick={() => setShareMenuStationId(shareMenuStationId === s.id ? "" : s.id)} className="mt-3 w-full rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-200">↗ Share radio</button>
        {shareMenuStationId === s.id && <div className="mt-2 grid grid-cols-2 gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(`Listen to ${s.name} on HQ RADIO BROADCAST: ${stationShareUrl(s)}`)}`} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-2 text-center text-xs">WhatsApp</a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(stationShareUrl(s))}`} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-2 text-center text-xs">Facebook</a>
          <a href={`https://t.me/share/url?url=${encodeURIComponent(stationShareUrl(s))}&text=${encodeURIComponent(`Listen to ${s.name} on HQ RADIO BROADCAST`)}`} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-2 text-center text-xs">Telegram</a>
          <button onClick={() => { const url = stationShareUrl(s); navigator.clipboard.writeText(url).then(() => setSaveMessage("Station link copied!")).catch(() => window.prompt("Copy this station link:", url)); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Instagram · Copy link</button>
          <button onClick={() => { const url = stationShareUrl(s); navigator.clipboard.writeText(url).then(() => setSaveMessage("Station link copied!")).catch(() => window.prompt("Copy this station link:", url)); }} className="col-span-2 rounded-lg border border-white/10 px-3 py-2 text-xs">Copy link</button>
        </div>}
        {s.homepage && <a href={s.homepage} target="_blank" rel="noreferrer" className="mt-3 block text-center text-xs text-slate-400 underline">Official website</a>}
      </article>)}</div>}
      {showResults && !loading && !error && results.length === 0 && <p className="mt-8 text-slate-400">No stations match these filters.</p>}
      <p className="mt-8 text-xs leading-6 text-slate-500">Bitrate and codec are supplied by the directory and are not independent quality certifications. Some streams may not play in every browser.</p>
    </section>
    <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">HQ RADIO BROADCAST · A world of radio, selected for sound</footer>
    {currentStation && <div data-hq-fixed-player className="fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-[#0c1016]/95 px-3 py-2.5 shadow-xl backdrop-blur-2xl sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] p-1">
          {logoForStation(currentStation.id) ? <img src={logoForStation(currentStation.id)} alt="" className="h-full w-full object-contain" /> : <span className="font-bold text-[var(--theme-soft)]">{countryFlag(currentStation.country, stationLogos[currentStation.id]?.countryCode || "") || currentStation.name.slice(0, 2).toUpperCase()}</span>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-semibold text-white">{currentStation.name}</p>
            <span className={`shrink-0 text-[10px] font-bold uppercase tracking-wider ${playing === currentStation.id ? "text-[var(--theme-accent)]" : "text-slate-500"}`}>{playing === currentStation.id ? "● LIVE" : connecting === currentStation.id ? "CONNECTING" : "PAUSED"}</span>
          </div>
          <p className={`mt-1 truncate text-sm ${trackTitle ? "font-medium text-slate-100" : "text-xs text-slate-500"}`} title={trackTitle || "Track information unavailable"}>
            {trackTitle ? (trackTitle.includes(" - ") ? trackTitle.split(" - ").slice(0, 2).join(" — ") : trackTitle) : "Track / programme information unavailable"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" aria-label="Play or resume" title="Play / Resume" onClick={() => { if (playing !== currentStation.id) listen(currentStation); }} disabled={playing === currentStation.id || connecting === currentStation.id} className="rounded-lg bg-[var(--theme-accent)] px-3 py-2 text-sm font-semibold text-black disabled:opacity-40">Play</button>
          <button type="button" aria-label="Pause" title="Pause" onClick={() => { const audio = document.getElementById("hq-audio") as HTMLAudioElement | null; if (audio && playing === currentStation.id) { audio.pause(); setPlaying(""); setConnecting(""); } }} disabled={playing !== currentStation.id} className="rounded-lg border border-white/15 px-3 py-2 text-sm text-white disabled:opacity-40">Pause</button>
          <button type="button" aria-label="Stop" title="Stop" onClick={() => {
            const audio = document.getElementById("hq-audio") as HTMLAudioElement | null;
            if (playTimeoutRef.current !== null) {
              window.clearTimeout(playTimeoutRef.current);
              playTimeoutRef.current = null;
            }
            hlsRef.current?.destroy();
            hlsRef.current = null;
            if (audio) {
              audio.pause();
              audio.currentTime = 0;
              audio.removeAttribute("src");
              audio.dataset.isPlaying = "false";
              audio.load();
            }
            setPlaying("");
            setConnecting("");
            setError("");
            setTrackTitle("");
          }} className="rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200">Stop</button>
        </div>
      </div>
    </div>}
  </main>;
}
