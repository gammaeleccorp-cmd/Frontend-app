import { useEffect, useRef, useState } from "react";
import { getVehicleDirections } from "../api/directionsApi";
import { directionError } from "../utils/directions.mjs";
import { validCenter } from "../utils/geofence.mjs";

const empty = { phase: "idle", route: null, error: "", manual: false, origin: null };

// The containing page is keyed by deviceCode, isolating all route state per device.
export default function useVehicleDirections(deviceCode) {
  const [state, setState] = useState(empty);
  const pending = useRef(null);
  const sequence = useRef(0);
  const busy = useRef(false);

  const cancel = () => {
    ++sequence.current;
    pending.current?.abort();
    pending.current = null;
    busy.current = false;
  };
  useEffect(() => () => { ++sequence.current; pending.current?.abort(); }, []);

  const calculate = async (origin, manual, id) => {
    if (id !== sequence.current) return;
    if (!validCenter(origin)) {
      busy.current = false;
      setState(s => ({ ...s, phase: "idle", error: "موقعیت دریافتی معتبر نیست." }));
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setState(s => ({ ...s, phase: "routing", route: null, origin, manual, error: "" }));
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
    try {
      const route = await getVehicleDirections(deviceCode, origin, controller.signal);
      if (id === sequence.current && !controller.signal.aborted) setState({ phase: "idle", route, origin, manual, error: "" });
    } catch (error) {
      if (id === sequence.current) setState(s => ({ ...s, phase: "idle", route: null,
        error: directionError(timedOut ? { name: "TimeoutError" } : error) }));
    } finally {
      clearTimeout(timer);
      if (id === sequence.current) { busy.current = false; pending.current = null; }
    }
  };

  const locate = () => {
    if (!deviceCode || busy.current) return;
    cancel();
    const id = sequence.current;
    busy.current = true;
    setState({ ...empty, phase: "locating" });
    const fail = () => {
      if (id !== sequence.current) return;
      busy.current = false;
      setState({ ...empty, error: "موقعیت گوشی دریافت نشد؛ مجوز مکان را بررسی کنید یا مبدأ را روی نقشه انتخاب کنید." });
    };
    if (!navigator.geolocation) { fail(); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => calculate([coords.latitude, coords.longitude], false, id), fail,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    );
  };
  const selectOrigin = () => { cancel(); setState({ ...empty, phase: "selecting" }); };
  const pickOrigin = (origin) => {
    if (state.phase !== "selecting" || busy.current || !deviceCode) return;
    busy.current = true;
    calculate(origin, true, ++sequence.current);
  };
  const recalculate = () => {
    if (busy.current) return;
    if (!state.manual || !state.origin) { locate(); return; }
    busy.current = true;
    calculate(state.origin, true, ++sequence.current);
  };
  return { ...state, busy: ["locating", "routing"].includes(state.phase), locate, selectOrigin, pickOrigin,
    recalculate, clear: () => { cancel(); setState(empty); } };
}
