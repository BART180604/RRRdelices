import nodemailer, { type Transporter } from "nodemailer";

export interface Mailer {
  sendOtp(email: string, code: string): Promise<void>;
}

export class SmtpMailer implements Mailer {
  private readonly transporter: Transporter;

  constructor(
    private readonly smtpUrl: string,
    private readonly from: string,
  ) {
    this.transporter = nodemailer.createTransport(smtpUrl);
  }

  async sendOtp(email: string, code: string): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: email,
      subject: "Votre code de vérification Triple R Délices",
      text: `Votre code de vérification est ${code}. Il expire dans 5 minutes.`,
      html: `<p>Votre code de vérification est <strong>${code}</strong>.</p><p>Il expire dans 5 minutes.</p>`,
    });
  }
}
