UPDATE settings SET value = '"gpt-5.4-mini"', description = 'Модель OpenAI' WHERE key = 'openai_model';

INSERT INTO settings (key, value, description) VALUES
  ('daily_budget_usd', '0.20', 'Дневной лимит расходов OpenAI'),
  ('monthly_budget_usd', '5.00', 'Месячный лимит расходов OpenAI'),
  ('budget_alert_threshold_percent', '80', 'Порог уведомления о бюджете (%)'),
  ('unique_country_per_batch', 'true', 'Уникальная страна в каждом батче'),
  ('unique_category_per_batch', 'true', 'Уникальная категория в каждом батче'),
  ('avoid_recent_countries', '10', 'Не повторять последние N стран'),
  ('avoid_recent_topics', '20', 'Не повторять последние N тем'),
  ('content_language', '"en"', 'Язык контента (en/ru)')
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description;
