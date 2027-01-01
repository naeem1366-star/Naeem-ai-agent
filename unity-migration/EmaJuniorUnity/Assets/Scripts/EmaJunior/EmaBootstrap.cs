using System.Collections;
using UnityEngine;
using UnityEngine.Networking;

namespace EmaJunior
{
    /// <summary>
    /// Entry point for the migration skeleton: loads the asset manifest,
    /// builds the placeholder city, then tries secure ticket entry.
    /// Without a host ticket it stays in offline placeholder mode and says so;
    /// it never fabricates a session, profile or credit balance.
    /// </summary>
    public sealed class EmaBootstrap : MonoBehaviour
    {
        [Tooltip("Create via Assets > Create > EMA Junior > Config.")]
        public EmaConfig config;

        [Tooltip("Scene builder; created automatically when empty.")]
        public CitySceneBuilder sceneBuilder;

        private EmaApiClient _api;
        private AssetManifest _manifest;

        private IEnumerator Start()
        {
            if (sceneBuilder == null)
                sceneBuilder = gameObject.AddComponent<CitySceneBuilder>();

            yield return LoadManifest();

            if (_manifest != null)
                sceneBuilder.Build(_manifest);

            if (config == null || !config.IsConfigured)
            {
                Debug.LogWarning("EMA Junior: EmaConfig is not set; offline placeholder mode.");
                yield break;
            }

            _api = new EmaApiClient(config);
            var ticket = SecureEntry.TakeTicket();
            if (string.IsNullOrEmpty(ticket))
            {
                Debug.Log("EMA Junior: no host entry ticket; waiting for host sign-in.");
                yield break;
            }

            yield return _api.JoinWithTicket(ticket, OnJoined, OnEntryError);
        }

        private void OnJoined(InitResponse init)
        {
            var resident = init.me != null ? init.me.id : 0;
            Debug.Log("EMA Junior: joined city as resident " + resident +
                      ", build=" + (init.permissions != null && init.permissions.build));

            // Render the player's own server blueprint next to the plaza.
            if (_manifest != null && init.me != null && init.me.bp != null &&
                _manifest.world != null)
            {
                var step = _manifest.world.gridStepM > 0f ? _manifest.world.gridStepM : 46f;
                sceneBuilder.BuildBlueprint(_manifest, init.me.bp, new Vector3(step, 0f, 0f));
            }
        }

        private void OnEntryError(string error)
        {
            // Displayable Persian message comes from the server when present.
            Debug.LogWarning("EMA Junior: city entry failed: " + error);
        }

        private IEnumerator LoadManifest()
        {
            if (sceneBuilder.manifestAsset != null)
            {
                _manifest = AssetManifest.Parse(sceneBuilder.manifestAsset.text);
                yield break;
            }

            var path = Application.streamingAssetsPath + "/asset-manifest.json";
            using (var request = UnityWebRequest.Get(path))
            {
                yield return request.SendWebRequest();
                if (request.result == UnityWebRequest.Result.Success)
                    _manifest = AssetManifest.Parse(request.downloadHandler.text);
                else
                    Debug.LogError("EMA Junior: could not load asset-manifest.json from StreamingAssets.");
            }
        }

        private void OnApplicationPause(bool paused)
        {
            // Unity as a Library lifecycle hook: the host owns pause/resume;
            // the session token stays in memory and is revalidated by /sync.
            if (!paused && _api != null && _api.HasSession && _api.LastInit != null)
            {
                StartCoroutine(_api.Sync(
                    new PlayerPosition { x = 0f, z = 0f, y = 0f, a = 0f, car = false, speed = 0f },
                    _api.LastInit.epoch,
                    _ => { },
                    error => Debug.LogWarning("EMA Junior: resume sync failed: " + error)));
            }
        }
    }
}
