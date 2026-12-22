// The installed viewer always comes from its connector, whichever name the server has. The
// public demo and a page opened from the disk have none.
export const connected = !__DEMO__ && /^https?:$/.test(location.protocol);
