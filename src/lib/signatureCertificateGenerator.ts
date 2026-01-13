import jsPDF from 'jspdf';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface SignatureCertificateData {
  documentTitle: string;
  documentHash: string;
  signataireName: string;
  signataireEmail: string;
  signataireTelephone?: string;
  demandeurEmail: string;
  dateSignature: string;
  ipAddress: string;
  userAgent: string;
  consentementExplicite: boolean;
  dateConsentement: string;
  smsVerified: boolean;
  signatureImageData: string;
}

export function generateSignatureCertificatePDF(data: SignatureCertificateData): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let yPos = 20;

  // Colors
  const primaryColor: [number, number, number] = [12, 197, 221]; // #0cc5dd
  const darkColor: [number, number, number] = [10, 10, 15]; // #0a0a0f
  const grayColor: [number, number, number] = [100, 100, 100];
  const lightGray: [number, number, number] = [240, 240, 240];

  // Header
  doc.setFillColor(...darkColor);
  doc.rect(0, 0, pageWidth, 45, 'F');

  doc.setTextColor(...primaryColor);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('CERTIFICAT DE SIGNATURE', pageWidth / 2, 22, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('ÉLECTRONIQUE', pageWidth / 2, 32, { align: 'center' });
  
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Conforme au règlement eIDAS (UE) N° 910/2014', pageWidth / 2, 40, { align: 'center' });

  yPos = 55;

  // Document info section
  doc.setFillColor(...lightGray);
  doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 35, 3, 3, 'F');
  
  doc.setTextColor(...darkColor);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('DOCUMENT', margin + 5, yPos + 8);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Titre : ${data.documentTitle}`, margin + 5, yPos + 17);
  
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.text('Empreinte SHA-256 :', margin + 5, yPos + 25);
  
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  // Split hash into two lines if too long
  const hashPart1 = data.documentHash.substring(0, 32);
  const hashPart2 = data.documentHash.substring(32);
  doc.text(hashPart1, margin + 5, yPos + 30);
  if (hashPart2) {
    doc.text(hashPart2, margin + 5, yPos + 34);
  }

  yPos += 42;

  // Signataire section
  doc.setFillColor(...lightGray);
  doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 30, 3, 3, 'F');
  
  doc.setTextColor(...darkColor);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('SIGNATAIRE', margin + 5, yPos + 8);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Nom : ${data.signataireName}`, margin + 5, yPos + 17);
  doc.text(`Email : ${data.signataireEmail}`, margin + 5, yPos + 24);
  
  if (data.signataireTelephone) {
    doc.text(`Téléphone : ${data.signataireTelephone} (vérifié par SMS)`, pageWidth / 2, yPos + 17);
  }

  yPos += 37;

  // Technical info section
  doc.setFillColor(...lightGray);
  doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 45, 3, 3, 'F');
  
  doc.setTextColor(...darkColor);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('INFORMATIONS TECHNIQUES', margin + 5, yPos + 8);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  
  const formattedDate = format(new Date(data.dateSignature), "dd MMMM yyyy 'à' HH:mm:ss", { locale: fr });
  doc.text(`Date et heure : ${formattedDate}`, margin + 5, yPos + 17);
  doc.text(`Adresse IP : ${data.ipAddress}`, margin + 5, yPos + 24);
  
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.text(`Navigateur : ${data.userAgent.substring(0, 80)}${data.userAgent.length > 80 ? '...' : ''}`, margin + 5, yPos + 31);
  
  doc.setTextColor(...darkColor);
  doc.setFontSize(10);
  doc.text(`Consentement explicite : ${data.consentementExplicite ? 'Oui' : 'Non'}`, margin + 5, yPos + 38);
  
  if (data.consentementExplicite) {
    const consentDate = format(new Date(data.dateConsentement), "dd/MM/yyyy 'à' HH:mm:ss", { locale: fr });
    doc.text(`Date du consentement : ${consentDate}`, pageWidth / 2, yPos + 38);
  }

  yPos += 52;

  // SMS verification section
  doc.setFillColor(...lightGray);
  doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 15, 3, 3, 'F');
  
  doc.setTextColor(...darkColor);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('VÉRIFICATION SMS', margin + 5, yPos + 10);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const smsStatus = data.smsVerified ? '✓ Vérifié' : 'Non applicable';
  doc.text(smsStatus, margin + 60, yPos + 10);

  yPos += 22;

  // Signature image section
  doc.setFillColor(...lightGray);
  doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 45, 3, 3, 'F');
  
  doc.setTextColor(...darkColor);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('SIGNATURE GRAPHIQUE', margin + 5, yPos + 8);
  
  // Add signature image
  if (data.signatureImageData && data.signatureImageData.startsWith('data:image')) {
    try {
      doc.addImage(data.signatureImageData, 'PNG', margin + 5, yPos + 12, 60, 28, undefined, 'FAST');
    } catch (e) {
      console.error('Error adding signature image to PDF:', e);
      doc.setFontSize(10);
      doc.text('[Signature graphique]', margin + 5, yPos + 25);
    }
  }

  yPos += 52;

  // Legal mentions section
  doc.setFillColor(...darkColor);
  doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 35, 3, 3, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('MENTIONS LÉGALES', margin + 5, yPos + 8);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const legalText = [
    'Cette signature électronique a été apposée conformément au règlement (UE) N° 910/2014',
    'du Parlement européen et du Conseil (eIDAS). Le signataire a expressément consenti à',
    'signer ce document électroniquement. Ce certificat atteste de l\'intégrité du document',
    'et de l\'identité du signataire au moment de la signature.',
  ];
  
  legalText.forEach((line, index) => {
    doc.text(line, margin + 5, yPos + 15 + (index * 5));
  });

  yPos += 42;

  // Footer
  doc.setTextColor(...grayColor);
  doc.setFontSize(8);
  doc.text(`Demandeur : ${data.demandeurEmail}`, margin, yPos);
  
  const generatedDate = format(new Date(), "dd/MM/yyyy 'à' HH:mm:ss", { locale: fr });
  doc.text(`Certificat généré le : ${generatedDate}`, margin, yPos + 5);
  
  doc.setFontSize(10);
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.text('i-a.partners', pageWidth - margin, yPos + 3, { align: 'right' });

  // Return as base64 data URL
  return doc.output('datauristring');
}

export function downloadSignatureCertificate(data: SignatureCertificateData, filename: string = 'certificat-signature.pdf') {
  const pdfDataUrl = generateSignatureCertificatePDF(data);
  
  const link = document.createElement('a');
  link.href = pdfDataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
