const path = require('path');

// DATA_DIR env var lets a second, fully separate instance (e.g. another
// person's mailing) use its own data folder: templates, lists, history,
// sender credentials and uploads.
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', '..', 'pratik-data'); // this branch is Pratik's instance

const UPLOAD_DIR = path.join(
  DATA_DIR,
  'uploads'
);

module.exports = {
  DATA_DIR,

  UPLOAD_DIR,

  EXTRACTED_EMAILS_FILE: path.join(
    DATA_DIR,
    'extracted_emails.txt'
  ),

  SENT_EMAILS_FILE: path.join(
    DATA_DIR,
    'sent_emails.json'
  ),

  FOLLOWUP_TRACKER_FILE: path.join(
    DATA_DIR,
    'followup_tracker.json'
  ),

  SEND_HISTORY_FILE: path.join(
    DATA_DIR,
    'send_history.xlsx'
  ),

  EMAIL_TEMPLATE_FILE: path.join(
    DATA_DIR,
    'email_template.json'
  ),

  RESUME_FILE: path.join(
    UPLOAD_DIR,
    'resume.pdf'
  )
};