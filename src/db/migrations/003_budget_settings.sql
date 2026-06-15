UPDATE settings SET value = '"gpt-5.4-mini"', description = 'Модель OpenAI' WHERE key = 'openai_model';

INSERT INTO settings (key, value, description) VALUES
  ('daily_budget_usd', '0.20', 'Дневной лимит расходов OpenAI'),
  ('monthly_budget_usd', '5.00', 'Месячный лимит расходов OpenAI'),
  ('budget_alert_threshold_percent', '80', 'Порог уведомления о бюджете (%)')
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description;
