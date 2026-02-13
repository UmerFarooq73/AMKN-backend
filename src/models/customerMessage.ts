import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Customer } from './customer';
import { Consultant } from './consultant';

// Define ContactMessage model
export class ContactMessage extends Model<InferAttributes<ContactMessage>, InferCreationAttributes<ContactMessage>> {
  declare contactMessageId?: CreationOptional<number>;
  declare subject: string;
  declare description: string;
  declare customerId: ForeignKey<Customer['customerId']> | null; // Optional foreign key
  declare consultantId: ForeignKey<Consultant['consultantId']> | null; // Optional foreign key
  declare customer?: NonAttribute<Customer | null>; // Optional association
  declare consultant?: NonAttribute<Consultant | null>; // Optional association
}

// Initialize the ContactMessage model
export function initializeContactMessage(sequelize: Sequelize) {
  ContactMessage.init(
    {
      contactMessageId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      subject: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: true, // Allow NULL values for customerId
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: true, // Allow NULL values for consultantId
      },
    },
    {
      sequelize,
      modelName: 'ContactMessage',
      tableName: 'contact_messages',
      underscored: true,
      timestamps: true,
    },
  );
}

// Establish relations for ContactMessage
export function establishRelationsContactMessage() {
  // Define association with Customer
  ContactMessage.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
    onDelete: 'SET NULL', // If the customer is deleted, set customerId to NULL
    onUpdate: 'CASCADE', // If the customer's ID changes, update it in the relation
  });

  // Define association with Consultant
  ContactMessage.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
    onDelete: 'SET NULL', // If the consultant is deleted, set consultantId to NULL
    onUpdate: 'CASCADE', // If the consultant's ID changes, update it in the relation
  });

  // Define reverse association for Customer
  Customer.hasMany(ContactMessage, {
    foreignKey: 'customerId',
    as: 'contactMessages',
  });

  // Define reverse association for Consultant
  Consultant.hasMany(ContactMessage, {
    foreignKey: 'consultantId',
    as: 'contactMessages',
  });
}
