"use client";
import { LuCircleX } from "react-icons/lu";
import Modal from ".";
import Input from "../Ui/Input";
import { useState } from "react";
import Button from "../Ui/Button";

const SendReportModal = ({
  show,
  onClose,
  sendMail,
}: {
  show: boolean;
  onClose: () => void;
  sendMail: (mail: string) => void;
}) => {
  const [email, setEmail] = useState("");

  return (
    <Modal show={show} wrapperClassName="w-2/5">
      <div className="relative">
        <div className="flex justify-end">
          <button onClick={onClose} className="p-3 text-slate-400">
            <LuCircleX size={25} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMail(email);
          }}
          className="px-6 pb-6"
        >
          <Input
            label="Enter Email to Send Report"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-3"
          />
          <Button type="button" name="Send Email" variant="filled" />
        </form>
      </div>
    </Modal>
  );
};

export default SendReportModal;
