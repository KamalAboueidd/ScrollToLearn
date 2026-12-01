-- Seed initial topics and default site settings

INSERT OR IGNORE INTO topics (id, name, slug, description, icon) VALUES
  ('topic_se', 'Software Engineering', 'software-engineering', 'Architecture, craftsmanship, testing, and lessons from building real-world software.', 'code'),
  ('topic_sd', 'System Design', 'system-design', 'Distributed systems, scalability, reliability, caching, and infrastructure patterns.', 'layers'),
  ('topic_js', 'JavaScript', 'javascript', 'Language internals, runtimes, async patterns, and modern ECMAScript features.', 'braces'),
  ('topic_react', 'React', 'react', 'Component architecture, state management, rendering performance, and ecosystem patterns.', 'atom'),
  ('topic_ai', 'Artificial Intelligence', 'artificial-intelligence', 'LLMs, agents, embeddings, model architectures, and practical AI engineering.', 'sparkles'),
  ('topic_cs', 'Computer Science', 'computer-science', 'Algorithms, data structures, compilers, operating systems, and foundational theory.', 'cpu'),
  ('topic_web', 'Web Development', 'web-development', 'Browsers, CSS, accessibility, web standards, and edge computing.', 'globe'),
  ('topic_tools', 'Developer Tools', 'developer-tools', 'CLIs, editors, workflows, automation, and productivity discoveries.', 'wrench');

INSERT OR IGNORE INTO site_settings (key, value) VALUES
  ('site_name', 'Scroll to Learn'),
  ('site_tagline', 'Things I discover. Things I learn. Things I keep.'),
  ('site_description', 'A personal archive of ideas, concepts, and discoveries from software engineering, AI, and technology.'),
  ('about_intro', 'Scroll to Learn is my personal knowledge archive. Every day, we scroll past hundreds of interesting ideas, technical threads, demos, and concepts on social media. Most of them vanish into the feed. This space exists to slow down—to capture what sparks curiosity, research it deeply, understand how it works, and keep it as structured writing.');
