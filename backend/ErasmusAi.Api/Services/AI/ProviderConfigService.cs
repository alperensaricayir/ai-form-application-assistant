using ErasmusAi.Api.Services.Security;

namespace ErasmusAi.Api.Services.AI
{
    public class ProviderConfigService
    {
        private readonly EncryptedKeyStore _keyStore;
        private string _currentProvider = "ollama"; // Default
        private readonly Dictionary<string, string> _currentModels = new();
        
        public ProviderConfigService(EncryptedKeyStore keyStore)
        {
            _keyStore = keyStore;
        }

        public string CurrentProvider => _currentProvider;

        public string? GetModel(string provider)
        {
            if (string.IsNullOrWhiteSpace(provider)) return null;
            var key = provider.Trim().ToLowerInvariant();
            return _currentModels.TryGetValue(key, out var model) ? model : null;
        }

        public void SetModel(string provider, string model)
        {
            if (string.IsNullOrWhiteSpace(provider) || string.IsNullOrWhiteSpace(model)) return;
            var key = provider.Trim().ToLowerInvariant();
            _currentModels[key] = model.Trim();
        }

        public void SetProvider(string provider)
        {
            _currentProvider = provider.ToLowerInvariant();
        }

        public void SetApiKey(string provider, string key)
        {
            _keyStore.SetKey(provider.ToLowerInvariant(), key);
        }

        public string? GetApiKey(string provider)
        {
            return _keyStore.GetKey(provider.ToLowerInvariant());
        }
    }
}
