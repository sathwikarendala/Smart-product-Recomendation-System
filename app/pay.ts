export async function launch(options: any) {
  const win = window as any;
  if (!win.Razorpay)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve();
      script.onerror = () => reject(Error("Payment window unavailable"));
      document.head.appendChild(script);
    });
  return new Promise<any>((resolve, reject) => {
    const gateway = new win.Razorpay({
      ...options,
      name: "Prism",
      description: "Test checkout",
      currency: "INR",
      theme: { color: "#5237dc" },
      handler: resolve,
      modal: { ondismiss: () => reject(Error("Payment cancelled")) },
    });
    gateway.open();
  });
}
