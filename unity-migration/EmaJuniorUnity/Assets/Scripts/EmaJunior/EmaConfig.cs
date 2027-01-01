using UnityEngine;

namespace EmaJunior
{
    /// <summary>
    /// Client configuration. Only public values belong here: the Supabase URL
    /// and the publishable/anon key (the same public key used by
    /// website/city.html). NEVER put the service_role/secret key, the city
    /// admin key (IMA_CITY_APP_KEY) or any AI key in the client.
    /// See unity-migration/API-CONTRACT.md.
    /// </summary>
    [CreateAssetMenu(menuName = "EMA Junior/Config", fileName = "EmaConfig")]
    public sealed class EmaConfig : ScriptableObject
    {
        [Tooltip("e.g. https://<project>.supabase.co")]
        public string supabaseUrl = "";

        [Tooltip("Publishable/anon key only. Never a service or secret key.")]
        public string publishableKey = "";

        public string FunctionsBaseUrl =>
            (supabaseUrl ?? string.Empty).TrimEnd('/') + "/functions/v1";

        public string CityApiBaseUrl => FunctionsBaseUrl + "/junior-city-v4-api/v1";

        public bool IsConfigured =>
            !string.IsNullOrWhiteSpace(supabaseUrl) &&
            supabaseUrl.StartsWith("https://", System.StringComparison.OrdinalIgnoreCase) &&
            !string.IsNullOrWhiteSpace(publishableKey) &&
            publishableKey.IndexOf("service", System.StringComparison.OrdinalIgnoreCase) < 0;
    }
}
