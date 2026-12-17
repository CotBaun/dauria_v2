import { FormEvent, useState } from 'react';
import { adminApi } from './adminApi';

interface LoginViewProps {
  onSuccess: (username: string) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminApi.login(username, password);
      onSuccess(res.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось войти.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="adm-login-wrap">
      <form className="adm-login-card" onSubmit={handleSubmit}>
        <h1>Мастерская портала</h1>
        <p className="adm-subtitle">Управление стихами, картинами и музыкальным слоем</p>

        {error && <div className="adm-alert adm-alert--error">{error}</div>}

        <div className="adm-field">
          <label htmlFor="adm-user">Логин</label>
          <input
            id="adm-user"
            className="adm-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </div>

        <div className="adm-field">
          <label htmlFor="adm-pass">Пароль</label>
          <input
            id="adm-pass"
            type="password"
            className="adm-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <button
          type="submit"
          className="adm-btn adm-btn--primary"
          style={{ width: '100%', justifyContent: 'center' }}
          disabled={loading}
        >
          {loading ? 'Проверка…' : 'Войти'}
        </button>
      </form>
    </div>
  );
}
