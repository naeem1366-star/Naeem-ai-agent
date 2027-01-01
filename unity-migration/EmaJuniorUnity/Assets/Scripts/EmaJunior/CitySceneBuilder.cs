using UnityEngine;

namespace EmaJunior
{
    /// <summary>
    /// Placeholder city builder driven by asset-manifest.json. It proves the
    /// ID/coordinate pipeline (landmark grid, building half extents, colors)
    /// before real art exists. Replace the boxes with Addressables prefabs
    /// keyed by each entry's addressableKey; do not rename IDs.
    /// </summary>
    public sealed class CitySceneBuilder : MonoBehaviour
    {
        [Tooltip("Optional; when empty the manifest is loaded from StreamingAssets by EmaBootstrap.")]
        public TextAsset manifestAsset;

        [Tooltip("Height of one placeholder floor, metres.")]
        public float floorHeightM = 3f;

        private Transform _root;

        public void Build(AssetManifest manifest)
        {
            if (manifest == null || manifest.world == null)
            {
                Debug.LogError("EMA Junior: asset manifest is missing; city not built.");
                return;
            }

            if (_root != null)
                Destroy(_root.gameObject);
            _root = new GameObject("EmaCityPlaceholder").transform;
            _root.SetParent(transform, false);

            var step = manifest.world.gridStepM > 0f ? manifest.world.gridStepM : 46f;

            // Landmark pads on the same deterministic grid as the web city.
            if (manifest.world.landmarks != null)
            {
                foreach (var landmark in manifest.world.landmarks)
                {
                    if (landmark == null) continue;
                    var pad = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    pad.name = "Landmark_" + landmark.gridX + "_" + landmark.gridZ;
                    pad.transform.SetParent(_root, false);
                    pad.transform.localScale = new Vector3(step * 0.9f, 0.2f, step * 0.9f);
                    pad.transform.localPosition = AssetManifest.WebToUnity(
                        landmark.gridX * step, 0.1f, landmark.gridZ * step);
                    SetColor(pad, manifest.ColorOrDefault("mint", Color.green));
                }
            }

            // One sample plot next to the plaza, using real catalog extents.
            BuildSamplePlot(manifest, new Vector3(step, 0f, 0f));
        }

        /// <summary>
        /// Places a player's server blueprint (bp.items) as placeholders.
        /// Ownership and layout come from the server; this only renders them.
        /// </summary>
        public void BuildBlueprint(AssetManifest manifest, Blueprint blueprint, Vector3 plotCenterUnity)
        {
            if (manifest == null || blueprint == null || blueprint.items == null)
                return;
            if (_root == null)
            {
                _root = new GameObject("EmaCityPlaceholder").transform;
                _root.SetParent(transform, false);
            }

            foreach (var item in blueprint.items)
            {
                if (item == null || !manifest.TryGetBuilding(item.kind, out var def))
                    continue; // unknown kind: skip, never invent an asset

                var floors = Mathf.Max(1, item.levels > 0 ? item.levels : def.defaultFloors);
                var scale = item.scale > 0f ? item.scale : 1f;
                var width = def.halfExtentsM.x * 2f * scale;
                var depth = def.halfExtentsM.z * 2f * scale;
                if (item.turn % 2 != 0)
                {
                    var swap = width;
                    width = depth;
                    depth = swap;
                }
                var height = def.defaultFloors > 0 ? floors * floorHeightM : floorHeightM;

                var box = GameObject.CreatePrimitive(PrimitiveType.Cube);
                box.name = item.kind + "_" + item.id;
                box.transform.SetParent(_root, false);
                box.transform.localScale = new Vector3(width, height, depth);
                box.transform.localPosition = plotCenterUnity +
                    AssetManifest.WebToUnity(item.x, height * 0.5f, item.z);
                SetColor(box, manifest.ColorOrDefault(
                    string.IsNullOrEmpty(item.color) ? def.defaultColor : item.color,
                    Color.white));
            }
        }

        private void BuildSamplePlot(AssetManifest manifest, Vector3 centerUnity)
        {
            var sample = new Blueprint
            {
                items = new[]
                {
                    new BlueprintItem { id = "s0", kind = "house", x = -6f, z = -4f, color = "cream", levels = 2, scale = 1f },
                    new BlueprintItem { id = "s1", kind = "tree", x = -12f, z = 5f, scale = 1f },
                    new BlueprintItem { id = "s2", kind = "blossom", x = 12f, z = -10f, scale = 1f },
                    new BlueprintItem { id = "s3", kind = "lamp", x = -8f, z = 9f, scale = 1f },
                    new BlueprintItem { id = "s4", kind = "bench", x = 7f, z = -11f, scale = 1f }
                }
            };
            BuildBlueprint(manifest, sample, centerUnity);
        }

        private static void SetColor(GameObject target, Color color)
        {
            var renderer = target.GetComponent<Renderer>();
            if (renderer == null)
                return;
            // MaterialPropertyBlock avoids leaking material instances.
            var block = new MaterialPropertyBlock();
            renderer.GetPropertyBlock(block);
            block.SetColor("_BaseColor", color); // URP Lit
            block.SetColor("_Color", color);     // built-in fallback
            renderer.SetPropertyBlock(block);
        }
    }
}
