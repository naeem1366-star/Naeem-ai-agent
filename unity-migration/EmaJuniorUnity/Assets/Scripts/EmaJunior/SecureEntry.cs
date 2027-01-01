using UnityEngine;

namespace EmaJunior
{
    /// <summary>
    /// One-time entry ticket handoff for Unity as a Library.
    /// The host app obtains a 60-second ticket server-side and passes it to
    /// Unity (Android Intent extra "ema_entry_ticket", or a direct call to
    /// <see cref="SetTicketFromHost"/> from the host bridge). The ticket is
    /// held in memory only, handed out exactly once, and never written to
    /// PlayerPrefs, files or logs.
    /// </summary>
    public static class SecureEntry
    {
        private static string _pendingTicket;

        /// <summary>Called by the host bridge (e.g. UnitySendMessage).</summary>
        public static void SetTicketFromHost(string ticket)
        {
            _pendingTicket = string.IsNullOrWhiteSpace(ticket) ? null : ticket.Trim();
        }

        /// <summary>
        /// Returns the pending ticket once and clears it. Falls back to the
        /// Android launch Intent extra on device builds.
        /// </summary>
        public static string TakeTicket()
        {
            if (!string.IsNullOrEmpty(_pendingTicket))
            {
                var ticket = _pendingTicket;
                _pendingTicket = null;
                return ticket;
            }

#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var intent = activity.Call<AndroidJavaObject>("getIntent"))
                {
                    var ticket = intent.Call<string>("getStringExtra", "ema_entry_ticket");
                    if (!string.IsNullOrWhiteSpace(ticket))
                    {
                        // Remove so a recreated activity cannot replay it.
                        intent.Call("removeExtra", "ema_entry_ticket");
                        return ticket.Trim();
                    }
                }
            }
            catch (System.Exception)
            {
                // No host ticket available; caller shows the normal entry UI.
            }
#endif
            return null;
        }
    }
}
